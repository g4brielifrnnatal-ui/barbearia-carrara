// Controle de autenticação segura (Barbeiros e Administrador Master)

function openAuthModal() {
  if (AppState.currentProfile) {
    document.getElementById('private-dashboard').scrollIntoView({ behavior: 'smooth' });
    return;
  }
  document.getElementById('auth-modal').classList.remove('hidden');
}

function closeAuthModal() {
  document.getElementById('auth-modal').classList.add('hidden');
  document.getElementById('login-error').classList.add('hidden');
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const btn = document.getElementById('btn-login-submit');
  const errEl = document.getElementById('login-error');

  btn.disabled = true;
  btn.textContent = 'Autenticando...';
  errEl.classList.add('hidden');

  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw new Error('E-mail ou senha inválidos.');

    await loadAuthenticatedProfile(data.user);
    closeAuthModal();
    showToast(`Bem-vindo, ${AppState.currentProfile.nome}!`);
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Entrar no Painel';
  }
}

async function loadAuthenticatedProfile(user) {
  const { data: profile, error } = await supabaseClient
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (error || !profile) {
    await supabaseClient.auth.signOut();
    throw new Error('Perfil profissional não encontrado na tabela profiles.');
  }

  AppState.currentUser = user;
  AppState.currentProfile = profile;

  // Atualiza UI da barra superior e libera painel privado
  document.getElementById('auth-btn-label').textContent = profile.nome.split(' ')[0];
  const dashSection = document.getElementById('private-dashboard');
  dashSection.classList.remove('hidden');

  const isAdmin = profile.role === 'admin';
  document.getElementById('dashboard-role-badge').textContent = isAdmin
    ? 'Administrador Master'
    : 'Painel do Barbeiro';
  document.getElementById('dashboard-welcome').textContent = `Olá, ${profile.nome}`;

  // Exibe abas exclusivas do Administrador
  document.getElementById('tab-btn-servicos').classList.toggle('hidden', !isAdmin);
  document.getElementById('tab-btn-horarios').classList.toggle('hidden', !isAdmin);
  document.getElementById('block-barber-select-wrapper').classList.toggle('hidden', !isAdmin);

  if (typeof initPrivateDashboard === 'function') {
    await initPrivateDashboard();
  }
}

async function logoutEquipe() {
  await supabaseClient.auth.signOut();
  AppState.currentUser = null;
  AppState.currentProfile = null;
  document.getElementById('auth-btn-label').textContent = 'Área Restrita';
  document.getElementById('private-dashboard').classList.add('hidden');
  showToast('Sessão encerrada com segurança.');
}

// Restaura sessão ativa automaticamente ao recarregar a página
async function checkExistingSession() {
  const { data } = await supabaseClient.auth.getSession();
  if (data?.session?.user) {
    try {
      await loadAuthenticatedProfile(data.session.user);
    } catch (e) {
      console.warn(e.message);
    }
  }
}
