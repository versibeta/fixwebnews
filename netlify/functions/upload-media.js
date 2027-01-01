// Server-side upload endpoint. GitHub credentials stay in Netlify environment.
const SUPABASE_URL = 'https://ftptfbgedkmxalaarfak.supabase.co';
const KEY = 'sb_publishable_MXWgT8BZUywM82IkehZmiQ_LItMKjAg';
const reply = (statusCode, data) => ({ statusCode, headers: {'Content-Type':'application/json','Cache-Control':'no-store'}, body: JSON.stringify(data) });
const types = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','image/avif':'avif','video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'};
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return reply(405,{error:'Metode tidak didukung'});
  const token = (event.headers.authorization || '').replace(/^Bearer /i,'');
  if (!token) return reply(401,{error:'Silakan login kembali'});
  if (!process.env.GITHUB_MEDIA_TOKEN) return reply(503,{error:'GITHUB_MEDIA_TOKEN belum diatur di Netlify'});
  try {
    const headers = {apikey:KEY, Authorization:'Bearer '+token};
    const userRes = await fetch(SUPABASE_URL+'/auth/v1/user',{headers});
    if (!userRes.ok) return reply(401,{error:'Sesi tidak valid'});
    const user = await userRes.json();
    const profileRes = await fetch(SUPABASE_URL+'/rest/v1/profiles?id=eq.'+encodeURIComponent(user.id)+'&select=role,is_banned',{headers});
    if (!profileRes.ok) return reply(403,{error:'Profil tidak tersedia'});
    const profiles = await profileRes.json();
    const profile = profiles[0];
    if (!profile || profile.is_banned || !['admin','super_user'].includes(profile.role)) return reply(403,{error:'Akses ditolak'});
    const {type,content} = JSON.parse(event.body || '{}');
    const ext = types[type];
    if (!ext || typeof content !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(content)) return reply(400,{error:'Format file tidak valid'});
    const bytes = Buffer.from(content,'base64');
    if (!bytes.length || bytes.length > 4*1024*1024) return reply(413,{error:'Ukuran maksimum 4 MB'});
    const kind = type.startsWith('image/') ? 'gambar' : 'video';
    const path = 'upload/'+kind+'/'+require('crypto').randomUUID()+'.'+ext;
    const res = await fetch('https://api.github.com/repos/versibeta/fixwebnews/contents/'+path,{
      method:'PUT',headers:{Authorization:'Bearer '+process.env.GITHUB_MEDIA_TOKEN,Accept:'application/vnd.github+json','Content-Type':'application/json','User-Agent':'FixWebNews'},
      body:JSON.stringify({message:'Upload media '+path,content:bytes.toString('base64'),branch:'main'})
    });
    const data = await res.json();
    if (!res.ok) return reply(502,{error:'GitHub: '+(data.message || 'Upload gagal')});
    return reply(200,{url:data.content.download_url,type:kind==='gambar'?'image':'video'});
  } catch (e) { return reply(500,{error:'Upload gagal. Periksa konfigurasi server.'}); }
};
