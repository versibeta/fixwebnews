import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient(
  'https://ftptfbgedkmxalaarfak.supabase.co',
  'sb_publishable_MXWgT8BZUywM82IkehZmiQ_LItMKjAg',
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
);

const form = document.querySelector('[data-auth-form]');
const status = document.querySelector('[data-auth-status]');
const submit = form?.querySelector('[type="submit"]');

const emailToggle = document.querySelector('[data-email-toggle]');
emailToggle?.addEventListener('click', () => {
  if (!form) return;
  const willShow = form.hidden;
  form.hidden = !willShow;
  emailToggle.setAttribute('aria-expanded', String(willShow));
  emailToggle.textContent = willShow ? 'Tutup formulir email' : 'Lanjutkan dengan Email lainnya';
  if (willShow) form.querySelector('input')?.focus();
});

function showStatus(message, type = 'success') {
  if (!status) return;
  status.textContent = message;
  status.className = 'auth-status is-' + type;
}
function setBusy(busy) {
  if (!submit) return;
  submit.disabled = busy;
  submit.textContent = busy ? 'Memproses…' : (form.dataset.mode === 'register' ? 'Buat akun pengunjung' : 'Masuk dengan email');
}

document.querySelector('[data-google-auth]')?.addEventListener('click', async () => {
  const button = document.querySelector('[data-google-auth]');
  button.disabled = true;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + '/' }
  });
  if (error) {
    showStatus('Tidak dapat memulai Google: ' + error.message, 'error');
    button.disabled = false;
  }
});

form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const values = new FormData(form);
  const email = String(values.get('email') || '').trim();
  const password = String(values.get('password') || '');
  setBusy(true);
  showStatus('');

  try {
    if (form.dataset.mode === 'register') {
      const username = String(values.get('username') || '').trim();
      const confirm = String(values.get('confirm_password') || '');
      if (username.length < 3) throw new Error('Username minimal 3 karakter.');
      if (password.length < 8) throw new Error('Password minimal 8 karakter.');
      if (password !== confirm) throw new Error('Konfirmasi password belum sama.');
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { username, full_name: username },
          emailRedirectTo: window.location.origin + '/'
        }
      });
      if (error) throw error;
      if (data.session) {
        showStatus('Pendaftaran berhasil. Anda sudah masuk sebagai pengunjung. Mengalihkan ke beranda…');
        window.location.replace('/');
      } else {
        showStatus('Pendaftaran diterima. Silakan buka email ' + email + ' untuk memverifikasi akun sebelum masuk.');
        form.reset();
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      showStatus('Berhasil masuk. Mengalihkan ke beranda…');
      window.location.replace('/');
    }
  } catch (error) {
    showStatus(error.message || 'Terjadi kesalahan. Silakan coba kembali.', 'error');
  } finally {
    setBusy(false);
  }
});