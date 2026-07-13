(() => {
  'use strict';

  const config = window.PERPUS_SUPABASE || {};
  const loginScreen = document.getElementById('loginScreen');
  const form = document.getElementById('loginForm');
  const emailInput = document.getElementById('loginEmail');
  const passwordInput = document.getElementById('loginPassword');
  const submitButton = document.getElementById('loginSubmit');
  const message = document.getElementById('loginMessage');
  const forgotButton = document.getElementById('forgotPassword');
  const togglePassword = document.getElementById('togglePassword');
  const logoutButton = document.getElementById('logoutBtn');
  const rememberSession = document.getElementById('rememberSession');
  let failures = 0;
  let blockedUntil = 0;
  let allowAuthRedirect = false;

  const hasValidUrl = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(config.url || '');
  const key = typeof config.anonKey === 'string' ? config.anonKey.trim() : '';
  const hasValidKey = (key.startsWith('sb_publishable_') && key.length > 20) ||
    (key.startsWith('eyJ') && key.length > 80);
  const configured = hasValidUrl && hasValidKey && !key.includes('GANTI_');

  if (!configured || !window.supabase) {
    setMessage('Konfigurasi Supabase belum diisi. Buka supabase-config.js dan ikuti README.md.', 'error');
    submitButton.disabled = true;
    document.body.classList.remove('auth-pending');
    document.body.classList.add('auth-required');
    return;
  }

  const client = window.supabase.createClient(config.url, config.anonKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
      storage: window.localStorage
    }
  });
  window.perpusSupabase = client;

  function setMessage(text = '', type = '') {
    message.textContent = text;
    message.className = `login-message ${type}`.trim();
  }

  function setBusy(busy) {
    submitButton.disabled = busy;
    submitButton.classList.toggle('loading', busy);
    submitButton.querySelector('span').textContent = busy ? 'Memverifikasi...' : 'Masuk ke Dashboard';
  }

  function friendlyError(error) {
    const text = String(error?.message || '').toLowerCase();
    if (text.includes('invalid login')) return 'Email atau kata sandi salah.';
    if (text.includes('email not confirmed')) return 'Email akun belum dikonfirmasi.';
    if (text.includes('rate limit')) return 'Terlalu banyak percobaan. Coba kembali beberapa saat lagi.';
    return 'Login gagal. Periksa koneksi dan data akun Anda.';
  }

  function lockClientTemporarily() {
    failures += 1;
    if (failures < 5) return;
    const seconds = Math.min(300, 30 * Math.pow(2, failures - 5));
    blockedUntil = Date.now() + seconds * 1000;
  }

  async function showApp(session) {
    const user = session?.user;
    if (!user) return showLogin();
    let profile = null;
    try {
      const result = await client.from('profiles').select('full_name, role, is_active').eq('id', user.id).maybeSingle();
      if (result.error) throw result.error;
      profile = result.data;
      if (!profile || profile.is_active !== true || !['admin', 'petugas'].includes(profile.role)) {
        await client.auth.signOut();
        setMessage('Akun belum diizinkan atau telah dinonaktifkan oleh administrator.', 'error');
        return showLogin();
      }
    } catch (error) {
      console.error('Profile authorization failed:', error);
      await client.auth.signOut();
      setMessage('Izin akun tidak dapat diverifikasi. Periksa konfigurasi database.', 'error');
      return showLogin();
    }

    const displayName = profile.full_name || user.email?.split('@')[0] || 'Petugas';
    document.getElementById('userName').textContent = displayName;
    document.getElementById('userRole').textContent = profile.role === 'admin' ? 'Administrator' : 'Petugas';
    document.getElementById('userAvatar').textContent = displayName.charAt(0).toUpperCase();
    document.body.classList.remove('auth-pending', 'auth-required');
    document.body.classList.add('authenticated');
    loginScreen.setAttribute('aria-hidden', 'true');
    window.dispatchEvent(new CustomEvent('perpus-authenticated', { detail: { user, profile } }));
  }

  function showLogin() {
    document.body.classList.remove('auth-pending', 'authenticated');
    document.body.classList.add('auth-required');
    loginScreen.setAttribute('aria-hidden', 'false');
    passwordInput.value = '';
    setBusy(false);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const wait = Math.ceil((blockedUntil - Date.now()) / 1000);
    if (wait > 0) return setMessage(`Terlalu banyak percobaan. Tunggu ${wait} detik.`, 'error');

    allowAuthRedirect = true;
    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;
    if (password.length < 8) return setMessage('Kata sandi minimal 8 karakter.', 'error');

    setBusy(true);
    setMessage('Memeriksa akun...', 'info');
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) {
      allowAuthRedirect = false;
      lockClientTemporarily();
      setBusy(false);
      passwordInput.value = '';
      setMessage(friendlyError(error), 'error');
      return;
    }
    failures = 0;
    if (!rememberSession.checked) sessionStorage.setItem('perpus_logout_on_close', '1');
    else sessionStorage.removeItem('perpus_logout_on_close');
    setMessage('Login berhasil.', 'success');
    await showApp(data.session);
  });

  forgotButton.addEventListener('click', async () => {
    const email = emailInput.value.trim().toLowerCase();
    if (!email) return setMessage('Masukkan email akun terlebih dahulu.', 'error');
    forgotButton.disabled = true;
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: `${location.origin}${location.pathname}`
    });
    forgotButton.disabled = false;
    setMessage(error ? friendlyError(error) : 'Tautan pemulihan telah dikirim bila email terdaftar.', error ? 'error' : 'success');
  });

  togglePassword.addEventListener('click', () => {
    const visible = passwordInput.type === 'text';
    passwordInput.type = visible ? 'password' : 'text';
    togglePassword.textContent = visible ? '👁' : '🙈';
  });

  logoutButton.addEventListener('click', async () => {
    logoutButton.disabled = true;
    allowAuthRedirect = false;
    await client.auth.signOut({ scope: 'local' });
    logoutButton.disabled = false;
    showLogin();
    setMessage('Anda telah keluar dengan aman.', 'success');
  });

  client.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || event === 'USER_DELETED') {
      allowAuthRedirect = false;
      showLogin();
      return;
    }
    if (!allowAuthRedirect && (event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN')) {
      if (session) showLogin();
      return;
    }
    if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session) {
      showApp(session);
    }
  });

  (async () => {
    if (sessionStorage.getItem('perpus_logout_on_close') === '1') {
      sessionStorage.removeItem('perpus_logout_on_close');
      await client.auth.signOut({ scope: 'local' });
    }
    allowAuthRedirect = false;
    showLogin();
  })();
})();
