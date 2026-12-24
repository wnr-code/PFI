/* @vitest-environment happy-dom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { api } from '../src/lib/api.js';
import { go } from '../src/state.jsx';
import { Sidebar, BottomNav } from '../src/components/Shell.jsx';

const feedPosts = [
  {
    id: 'post-1', type: 'diskusi', author: 'Pengamat API', authorUsername: 'pengamat-api', authorAvatarUrl: 'https://example.test/pengamat-api.jpg', title: 'Diskusi dari API',
    body: 'Isi kiriman yang berasal langsung dari respons API.', city: 'Tasikmalaya',
    date: '2026-12-18T10:00:00.000Z', status: '', likes: 4, liked: false, commentCount: 1,
    comments: [{ id: 'comment-1', text: 'Komentar API', author: 'Pengamat Komentar', authorUsername: 'pengamat-komentar', authorAvatarUrl: 'https://example.test/pengamat-komentar.jpg', date: '2026-12-18T11:00:00.000Z' }],
    photo: '/api/photos/photo-1',
  },
  {
    id: 'post-2', type: 'rukyat', author: 'Pengamat Lapangan', authorUsername: 'pengamat-lapangan', title: 'Rukyat dari API',
    body: 'Laporan lapangan', city: 'Tasikmalaya', date: '2026-12-18T09:00:00.000Z',
    status: 'verified', latitude: -7.407, longitude: 108.142, observedAt: '2026-12-18T04:00:00+07:00',
    instrument: 'Teleskop API', weather: 'Cerah', visibility: 'Terlihat', likes: 2, liked: false, comments: [],
  },
];
const context = {
  data: { account: { id: 'user-1', name: 'Penguji', username: 'penguji', avatarUrl: '' }, groups: [], posts: [] },
  route: 'komunitas', lang: 'id', loc: { city: 'Tasikmalaya', lat: -7.407, lon: 108.142, elev: 698, offset: 7 },
  t: (id, en) => context.lang === 'en' ? (en || id) : id,
  tell: vi.fn(), update: vi.fn(), open: vi.fn(),
};

vi.mock('../src/state.jsx', () => ({ usePFI: () => context, go: vi.fn() }));
vi.mock('../src/lib/api.js', () => ({ api: vi.fn(), offlineStore: vi.fn(async () => {}), offlineGet: vi.fn(async () => undefined) }));
vi.mock('../src/components/GroupManager.jsx', () => ({ default: () => <div data-testid="group-manager"/> }));

import Komunitas from '../src/pages/Komunitas.jsx';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

beforeEach(() => {
  cleanup();
  context.route = 'komunitas'; context.lang = 'id';
  context.data = { account: { id: 'user-1', name: 'Penguji', username: 'penguji', avatarUrl: '' }, groups: [], posts: [] };
  vi.clearAllMocks();
  api.mockImplementation(async (path, method = 'GET', body = null) => {
    if (path === '/api/posts' && method === 'GET') return feedPosts;
    if (path === '/api/groups') return [];
    if (path === '/api/community-events') return { events: [], nextCursor: null };
    if (path === '/api/community-events/organizers') return [];
    if (path === '/api/posts' && method === 'POST') return { ...body, id: 'new-post', author: 'Penguji', date: new Date().toISOString(), likes: 0, liked: false, comments: [] };
    if (path === '/api/posts/post-1') return feedPosts[0];
    if (path === '/api/posts/post-1/like') return { ...feedPosts[0], liked: body.liked, likes: body.liked ? 5 : 4 };
    if (path === '/api/posts/post-1/comments') return { ...feedPosts[0], comments: [...feedPosts[0].comments, { id: 'comment-2', text: body.text, author: 'Penguji', authorUsername: 'penguji', date: new Date().toISOString() }] };
    throw new Error(`Unexpected API request: ${method} ${path}`);
  });
});

describe('Community API-backed interactions', () => {
  it('renders API photos and observation metadata and creates a Question through the FAB', async () => {
    render(<Komunitas/>);
    expect(await screen.findByText('Diskusi dari API')).toBeTruthy();
    expect((await screen.findByRole('img', { name: 'Foto laporan rukyat' })).getAttribute('src')).toBe('/api/photos/photo-1');
    expect(screen.getByRole('img', { name: 'Pengamat API — Foto profil' }).getAttribute('src')).toBe('https://example.test/pengamat-api.jpg');
    fireEvent.click(screen.getByRole('button', { name: /Observatorium/ }));
    const observationButton = screen.getByRole('button', { name: /Rincian pengamatan/ });
    expect(observationButton.getAttribute('aria-haspopup')).toBe('dialog');
    fireEvent.click(observationButton);
    const observationSheet = screen.getByRole('dialog', { name: 'Rincian pengamatan' });
    expect(within(observationSheet).getByText('Teleskop API')).toBeTruthy();
    expect(within(observationSheet).getByText('Terlihat')).toBeTruthy();
    fireEvent.click(within(observationSheet).getByRole('button', { name: 'Tutup rincian pengamatan' }));
    expect(screen.queryByRole('dialog', { name: 'Rincian pengamatan' })).toBeNull();

    expect(screen.getAllByRole('button', { name: 'Bagikan postingan' }).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Forum Diskusi/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Buat kiriman baru' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog.parentElement.parentElement).toBe(document.body);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tanya' }));
    fireEvent.change(within(dialog).getByLabelText('Bidang ilmu (wajib)'), { target: { value: 'ilmu-falak' } });
    fireEvent.change(within(dialog).getByLabelText('Judul (opsional)'), { target: { value: 'Pertanyaan API' } });
    fireEvent.change(within(dialog).getByLabelText('Apa yang ingin Anda bagikan?'), { target: { value: 'Bagaimana cara verifikasi data ini?' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Kirim pertanyaan' }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/posts', 'POST', expect.objectContaining({ type: 'tanya', title: 'Pertanyaan API', category: 'ilmu-falak' })));
    expect(go).not.toHaveBeenCalled();
  });

  it('loads the detail route and saves likes and comments through the API', async () => {
    context.route = 'komunitas/post-1';
    render(<Komunitas/>);
    expect(await screen.findByText('Isi kiriman yang berasal langsung dari respons API.')).toBeTruthy();
    expect(api).toHaveBeenCalledWith('/api/posts/post-1');

    fireEvent.click(screen.getByRole('button', { name: /4 suka/ }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/posts/post-1/like', 'POST', { liked: true }));
    fireEvent.change(screen.getByLabelText('Tulis komentar'), { target: { value: 'Komentar baru dari penguji' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim komentar' }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/posts/post-1/comments', 'POST', { text: 'Komentar baru dari penguji' }));
    expect(await screen.findByText('Komentar baru dari penguji')).toBeTruthy();
    expect(screen.getByText('@penguji')).toBeTruthy();
    expect(screen.getByText('@pengamat-komentar')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Pengamat Komentar — Foto profil' }).getAttribute('src')).toBe('https://example.test/pengamat-komentar.jpg');
  });

  it('opens native sharing from a post card', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share });
    render(<Komunitas/>);
    const button = (await screen.findAllByRole('button', { name: 'Bagikan postingan' }))[0];
    fireEvent.click(button);
    await waitFor(() => expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: expect.stringContaining('/komunitas/post-1') })));
  });

  it('falls back to initials when an author photo cannot be loaded', async () => {
    render(<Komunitas/>);
    const avatar = await screen.findByRole('img', { name: 'Pengamat API — Foto profil' });
    const postCard = avatar.closest('.community-post');
    fireEvent.error(avatar);
    await waitFor(() => expect(within(postCard).queryByRole('img', { name: 'Pengamat API — Foto profil' })).toBeNull());
    expect(screen.getByText('PA')).toBeTruthy();
  });

  it('loads the remaining comments from the detail endpoint', async () => {
    context.route = 'komunitas/post-1';
    const first = { ...feedPosts[0], commentCount: 2, comments: [feedPosts[0].comments[0]] };
    const all = { ...first, comments: [...first.comments, { id: 'comment-3', text: 'Komentar tambahan', author: 'Pengamat Tambahan', date: '2026-12-18T12:00:00.000Z' }] };
    api.mockImplementation(async (path) => {
      if (path === '/api/posts/post-1') return first;
      if (path === '/api/posts/post-1?comments=all') return all;
      throw new Error(`Unexpected API request: ${path}`);
    });
    render(<Komunitas/>);
    expect(await screen.findByText('Komentar API')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Muat semua komentar' }));
    expect(await screen.findByText('Komentar tambahan')).toBeTruthy();
    expect(api).toHaveBeenCalledWith('/api/posts/post-1?comments=all');
    expect(screen.queryByRole('button', { name: 'Muat semua komentar' })).toBeNull();
  });

  it('keeps long post and comment text available inside the scrollable sheet', async () => {
    const longText = 'Pengamatan '.repeat(350);
    api.mockImplementation(async path => {
      if (path === '/api/posts') return [{ ...feedPosts[0], body: longText, commentCount: 1 }];
      if (path === '/api/posts/post-1') return { ...feedPosts[0], body: longText, comments: [{ ...feedPosts[0].comments[0], text: longText }] };
      if (path === '/api/groups') return [];
      if (path === '/api/community-events') return { events: [] };
      if (path === '/api/community-events/organizers') return [];
      throw new Error(path);
    });
    render(<Komunitas/>);
    fireEvent.click((await screen.findAllByRole('button', { name: 'Buka komentar' }))[0]);
    const sheet = await screen.findByRole('dialog', { name: 'Komentar' });
    expect((await within(sheet).findAllByText(longText.trim())).length).toBeGreaterThanOrEqual(2);
    expect(sheet.querySelector('.post-detail-sheet-content')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Komentar' })).toBeNull());
  });

  it('opens comments in a bottom sheet without navigating to the detail route', async () => {
    render(<Komunitas/>);
    const commentButtons = await screen.findAllByRole('button', { name: 'Buka komentar' });
    fireEvent.click(commentButtons[0]);
    const sheet = await screen.findByRole('dialog', { name: 'Komentar' });
    expect(api).toHaveBeenCalledWith('/api/posts/post-1');
    expect(go).not.toHaveBeenCalled();
    expect(await within(sheet).findByText('Komentar API')).toBeTruthy();
    expect(sheet.parentElement.parentElement).toBe(document.body);
    expect(document.body.style.overflow).toBe('hidden');
    fireEvent.change(within(sheet).getByLabelText('Tulis komentar'), { target: { value: 'Komentar dari sheet' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Kirim komentar' }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/posts/post-1/comments', 'POST', { text: 'Komentar dari sheet' }));
    expect(await within(sheet).findByText('Komentar dari sheet')).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Tutup komentar' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Komentar' })).toBeNull());
    expect(document.body.style.overflow).not.toBe('hidden');

    fireEvent.click(commentButtons[0]);
    const reopenedSheet = await screen.findByRole('dialog', { name: 'Komentar' });
    fireEvent.click(reopenedSheet.parentElement);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Komentar' })).toBeNull());
  });

  it('separates forum, observatory, groups and events without duplicate shortcuts', async () => {
    render(<Komunitas/>);
    expect(await screen.findByText('Diskusi dari API')).toBeTruthy();
    expect(document.querySelectorAll('.knowledge-sections button')).toHaveLength(4);
    expect(screen.queryByText('Rukyat dari API')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Observatorium/ }));
    expect(screen.getByText('Rukyat dari API')).toBeTruthy();
    expect(screen.queryByText('Diskusi dari API')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Kelompok & Lembaga/ }));
    expect(screen.getByRole('button', { name: /Direktori lembaga/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Agenda & Kegiatan/ }));
    expect(await screen.findByText('Belum ada kegiatan publik.')).toBeTruthy();
    expect(document.querySelector('.community-stories')).toBeNull();
    expect(document.querySelector('.community-quick-composer')).toBeNull();
  });

  it('keeps public reading available and hides writing controls from guests', async () => {
    context.data.account = null;
    context.page = 'komunitas';
    render(<><Sidebar/><BottomNav/></>);
    expect(screen.getAllByRole('link', { name: 'Komunitas' }).length).toBe(2);
    cleanup();

    render(<Komunitas/>);
    expect(await screen.findByText('Diskusi dari API')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Buat kiriman baru' })).toBeNull();
    expect(document.querySelector('.community-quick-composer')).toBeNull();
    expect(context.open).not.toHaveBeenCalled();

    const commentButtons = screen.getAllByRole('button', { name: 'Buka komentar' });
    fireEvent.click(commentButtons[0]);
    const sheet = await screen.findByRole('dialog', { name: 'Komentar' });
    expect(await within(sheet).findByText('Komentar API')).toBeTruthy();
    expect(within(sheet).queryByLabelText('Tulis komentar')).toBeNull();
    expect(context.open).not.toHaveBeenCalled();
  });

});

describe('Research review and public event archive', () => {
  it('lets the author revise and request a review without implying approval', async () => {
    context.route = 'komunitas/research-1';
    const research = { ...feedPosts[0], id:'research-1', authorId:'user-1', title:'Penelitian awal', body:'Metode awal', category:'arah-kiblat', publicationKind:'penelitian', status:'revision', reviewNote:'Perlu sumber data lebih lengkap.' };
    api.mockImplementation(async (path, method, body) => {
      if (path === '/api/posts/research-1' && method === 'PUT') return { ...research,...body };
      if (path === '/api/posts/research-1') return research;
      if (path === '/api/posts/research-1/research-review' && method === 'POST') return { ...research,status:'pending',reviewNote:'' };
      throw new Error(`Unexpected ${path}`);
    });
    render(<Komunitas/>);
    expect(await screen.findByText('Perlu sumber data lebih lengkap.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Edit kiriman'}));
    const manage=screen.getByRole('dialog',{name:'Edit kiriman'});
    fireEvent.change(within(manage).getByLabelText('Isi'),{target:{value:'Metode baru dengan data lengkap'}});
    fireEvent.click(within(manage).getByRole('button',{name:'Simpan perubahan'}));
    await waitFor(()=>expect(api).toHaveBeenCalledWith('/api/posts/research-1','PUT',expect.objectContaining({body:'Metode baru dengan data lengkap'})));
    fireEvent.click(await screen.findByRole('button',{name:'Ajukan telaah penelitian'}));
    await waitFor(()=>expect(api).toHaveBeenCalledWith('/api/posts/research-1/research-review','POST',{}));
    expect(await screen.findByText(/publikasi ini belum ditelaah/)).toBeTruthy();
  });

  it('loads more public events separately from the ordinary feed', async () => {
    api.mockImplementation(async path => {
      if (path === '/api/posts') return feedPosts;
      if (path === '/api/groups' || path === '/api/community-events/organizers') return [];
      if (path === '/api/community-events') return { events:[{id:'event-a',title:'Seminar Falak A',body:'Terbuka',eventAt:'2027-01-01T10:00:00Z',eventLocation:'Kampus'}],nextCursor:'event-a' };
      if (path === '/api/community-events?before=event-a') return { events:[{id:'event-b',title:'Seminar Falak B',body:'Terbuka',eventAt:'2027-01-02T10:00:00Z',eventLocation:'Kampus'}],nextCursor:null };
      throw new Error(`Unexpected ${path}`);
    });
    context.route='komunitas';render(<Komunitas/>);
    fireEvent.click(screen.getByRole('button',{name:/Agenda & Kegiatan/}));
    expect(await screen.findByText('Seminar Falak A')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Muat kegiatan lainnya'}));
    expect(await screen.findByText('Seminar Falak B')).toBeTruthy();
    expect(api).toHaveBeenCalledWith('/api/community-events?before=event-a');
  });
});

describe('Interactive publication metadata', () => {
  it('opens a dismissible label sheet and filters by selected category', async () => {
    api.mockImplementation(async path => {
      if (path === '/api/posts') return [{...feedPosts[0],category:'ilmu-falak'}];
      if (path === '/api/groups' || path === '/api/community-events/organizers') return [];
      throw new Error(`Unexpected ${path}`);
    });
    render(<Komunitas/>);
    expect(await screen.findByText('Diskusi dari API')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Rincian kategori: Ilmu Falak'}));
    expect(screen.getByRole('dialog',{name:'Rincian publikasi'})).toBeTruthy();
    fireEvent.keyDown(window,{key:'Escape'});
    expect(screen.queryByRole('dialog',{name:'Rincian publikasi'})).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Rincian publikasi: Diskusi'}));
    fireEvent.click(screen.getByRole('button',{name:'Lihat publikasi kategori ini'}));
    expect(screen.queryByRole('dialog',{name:'Rincian publikasi'})).toBeNull();
    expect(screen.getByLabelText('Bidang ilmu').value).toBe('ilmu-falak');
    expect(screen.getByRole('link',{name:'Profil Pengamat API'}).getAttribute('href')).toBe('/u/pengamat-api');
  });
});

describe('Post management controls', () => {
  it('confirms own deletion and removes the deleted post from local state', async () => {
    context.route='komunitas/own-post';
    const owned={...feedPosts[0],id:'own-post',authorId:'user-1',category:'ilmu-falak'};
    api.mockImplementation(async (path,method,body)=>{
      if(path==='/api/posts/own-post' && method==='DELETE') return {ok:true};
      if(path==='/api/posts/own-post') return owned;
      throw new Error(`Unexpected ${path}`);
    });
    render(<Komunitas/>);
    expect(await screen.findByText(owned.body)).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Hapus kiriman'}));
    const dialog=screen.getByRole('dialog',{name:'Hapus kiriman'});
    expect(within(dialog).getByRole('button',{name:'Hapus permanen'}).disabled).toBe(true);
    fireEvent.change(within(dialog).getByLabelText(/Ketik HAPUS KIRIMAN/),{target:{value:'HAPUS KIRIMAN'}});
    fireEvent.click(within(dialog).getByRole('button',{name:'Hapus permanen'}));
    await waitFor(()=>expect(api).toHaveBeenCalledWith('/api/posts/own-post','DELETE',expect.objectContaining({confirmation:'HAPUS KIRIMAN'})));
    expect(go).toHaveBeenCalledWith('komunitas');
  });
  it('allows owner to delete someone else’s post without a reason but requires confirmation', async () => {
    context.route='komunitas/other-post';context.data.account={id:'site-owner',role:'owner',name:'Owner'};
    const other={...feedPosts[0],id:'other-post',authorId:'someone-else',category:'ilmu-falak'};
    api.mockImplementation(async (path,method,body)=>{
      if(path==='/api/posts/other-post' && method==='DELETE') return {ok:true};
      if(path==='/api/posts/other-post') return other;
      throw new Error(`Unexpected ${path}`);
    });
    render(<Komunitas/>);
    expect(await screen.findByText(other.body)).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Hapus kiriman'}));
    const dialog=screen.getByRole('dialog',{name:'Hapus kiriman'});
    expect(within(dialog).queryByLabelText(/Alasan tindakan owner/)).toBeFalsy();
    expect(within(dialog).getByRole('button',{name:'Hapus permanen'}).disabled).toBe(true);
    fireEvent.change(within(dialog).getByLabelText(/Ketik HAPUS KIRIMAN/),{target:{value:'HAPUS KIRIMAN'}});
    fireEvent.click(within(dialog).getByRole('button',{name:'Hapus permanen'}));
    await waitFor(()=>expect(api).toHaveBeenCalledWith('/api/posts/other-post','DELETE',{confirmation:'HAPUS KIRIMAN'}));
  });
  it('allows owner to change someone else’s post without entering a reason', async () => {
    context.route='komunitas/other-post';context.data.account={id:'site-owner',role:'owner',name:'Owner'};
    const other={...feedPosts[0],id:'other-post',authorId:'someone-else',category:'ilmu-falak'};
    api.mockImplementation(async (path,method,body)=>{
      if(path==='/api/posts/other-post' && method==='PUT') return {...other,...body};
      if(path==='/api/posts/other-post') return other;
      throw new Error(`Unexpected ${path}`);
    });
    render(<Komunitas/>);
    expect(await screen.findByText(other.body)).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Edit kiriman'}));
    const dialog=screen.getByRole('dialog',{name:'Edit kiriman'});
    fireEvent.change(within(dialog).getByLabelText('Isi'),{target:{value:'Perbaikan konten'}});
    expect(within(dialog).queryByLabelText(/Alasan tindakan owner/)).toBeFalsy();
    fireEvent.click(within(dialog).getByRole('button',{name:'Simpan perubahan'}));
    await waitFor(()=>expect(api).toHaveBeenCalledWith('/api/posts/other-post','PUT',expect.objectContaining({body:'Perbaikan konten'})));
  });
});

describe('PFI editorial identity', () => {
  it('shows an official editorial composer only to owner and uses the PFI photo', async () => {
    context.data.account={id:'site-owner',role:'owner',name:'Pengembang PFI'};
    api.mockImplementation(async(path,method,body)=>{
      if(path==='/api/posts'&&method==='POST') return {...body,id:'editorial-new',authorId:'site-owner',date:new Date().toISOString(),likes:0,comments:[]};
      if(path==='/api/editorial-posts') return [{...feedPosts[0],id:'editorial-1',authorId:'site-owner',authorRole:'owner',author:'Pengembang PFI',authorUsername:'developer',publicationKind:'redaksi',photo:null}];
      if(path==='/api/posts') return [{...feedPosts[0],id:'editorial-1',authorId:'site-owner',author:'Pengembang PFI',authorUsername:'developer',publicationKind:'redaksi',photo:null}];
      if(path==='/api/groups') return [];
      if(path==='/api/community-events') return {events:[],nextCursor:null};
      if(path==='/api/community-events/organizers') return [];
      throw new Error(`Unexpected ${path}`);
    });
    render(<Komunitas/>);
    fireEvent.click(screen.getByRole('button',{name:/Forum Diskusi/}));
    await waitFor(()=>expect(document.querySelector('img[src="/images/pfi-brand.png"]')).toBeTruthy());
    fireEvent.click(screen.getByRole('button',{name:'Buat kiriman baru'}));
    const dialog=screen.getByRole('dialog',{name:'Mulai diskusi'});
    fireEvent.click(within(dialog).getByRole('button',{name:'Redaksi PFI'}));
    fireEvent.change(within(dialog).getByLabelText('Bidang ilmu (wajib)'),{target:{value:'ilmu-falak'}});
    fireEvent.change(within(dialog).getByLabelText('Apa yang ingin Anda bagikan?'),{target:{value:'Panduan redaksi resmi'}});
    fireEvent.click(within(dialog).getByRole('button',{name:/Terbitkan|Kirim|Publikasi/}));
    await waitFor(()=>expect(api).toHaveBeenCalledWith('/api/posts','POST',expect.objectContaining({publicationKind:'redaksi',type:'diskusi'})));
  });
  it('does not offer editorial publishing to ordinary members', async () => {
    render(<Komunitas/>);
    fireEvent.click(screen.getByRole('button',{name:'Buat kiriman baru'}));
    expect(screen.queryByRole('button',{name:'Redaksi PFI'})).toBeFalsy();
  });
});

describe('Editorial shelf and publisher identity', () => {
  it('shows editorial posts once above every section and category, with lateral controls for multiple posts', async () => {
    api.mockImplementation(async path => {
      if (path === '/api/editorial-posts') return [
        {...feedPosts[0],id:'redaksi-a',title:'Redaksi Hisab',publicationKind:'redaksi',category:'hisab-rukyat',photo:null},
        {...feedPosts[0],id:'redaksi-b',title:'Redaksi Kiblat',publicationKind:'redaksi',category:'arah-kiblat',photo:null},
      ];
      if (path === '/api/posts') return [
        {...feedPosts[0],id:'redaksi-a',title:'Redaksi Hisab',publicationKind:'redaksi',category:'hisab-rukyat',photo:null},
        {...feedPosts[0],id:'redaksi-b',title:'Redaksi Kiblat',publicationKind:'redaksi',category:'arah-kiblat',photo:null},
        {...feedPosts[0],id:'ordinary',title:'Diskusi umum',photo:null},
      ];
      if (path === '/api/groups' || path === '/api/community-events/organizers') return [];
      if (path === '/api/community-events') return {events:[],nextCursor:null};
      throw new Error(`Unexpected ${path}`);
    });
    render(<Komunitas/>);
    expect(await screen.findByText('Redaksi Hisab')).toBeTruthy();
    expect(screen.getAllByText('Redaksi Kiblat')).toHaveLength(1);
    fireEvent.change(screen.getByLabelText('Bidang ilmu'),{target:{value:'ilmu-falak'}});
    expect(screen.getByText('Redaksi Hisab')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:/Observatorium/}));
    expect(screen.getByText('Redaksi Kiblat')).toBeTruthy();
    expect(screen.getByRole('button',{name:'Redaksi berikutnya'})).toBeTruthy();
    expect(screen.queryByRole('button',{name:'Redaksi PFI',exact:true})).toBeFalsy();
  });
  it('publishes as an eligible institution without spoofing an ordinary personal post', async () => {
    const page={id:'page-1',slug:'pesantren-falak',name:'Pesantren Falak'};
    api.mockImplementation(async(path,method,body)=>{
      if(path==='/api/posts') return [];
      if(path==='/api/groups'||path==='/api/community-events/organizers') return [];
      if(path==='/api/community-events') return {events:[],nextCursor:null};
      if(path==='/api/institution-pages/publishable') return {pages:[page]};
      if(path==='/api/institution-pages/pesantren-falak/posts'&&method==='POST') return {id:'official-new',...body,authorId:'user-1'};
      throw new Error(`Unexpected ${method} ${path}`);
    });
    render(<Komunitas/>);
    fireEvent.click(screen.getByRole('button',{name:'Buat kiriman baru'}));
    const select=await screen.findByLabelText('Terbitkan sebagai');
    fireEvent.change(select,{target:{value:'pesantren-falak'}});
    const dialog=screen.getByRole('dialog',{name:'Mulai diskusi'});
    fireEvent.change(within(dialog).getByLabelText('Bidang ilmu (wajib)'),{target:{value:'ilmu-falak'}});
    fireEvent.change(within(dialog).getByLabelText('Apa yang ingin Anda bagikan?'),{target:{value:'Panduan astronomi Islam'}});
    fireEvent.click(within(dialog).getByRole('button',{name:/Publikasikan diskusi/}));
    await waitFor(()=>expect(api).toHaveBeenCalledWith('/api/institution-pages/pesantren-falak/posts','POST',expect.objectContaining({category:'ilmu-falak',type:'diskusi'})));
    expect(api).not.toHaveBeenCalledWith('/api/posts','POST',expect.anything());
    expect(go).toHaveBeenCalledWith('lembaga/pesantren-falak/official-new');
  });
});
