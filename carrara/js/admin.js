// Painel operacional do Barbeiro e Administrador Master (CRUD protegido por RLS)

async function initPrivateDashboard() {
  const filterDate = document.getElementById('filter-dash-date');
  if (!filterDate.value) {
    filterDate.value = new Date().toISOString().split('T')[0];
  }

  // Popula seletor de barbeiros para bloqueio caso seja Admin
  const blockSelect = document.getElementById('block-barber-id');
  blockSelect.innerHTML = AppState.barbers
    .map((b) => `<option value="${b.id}">${b.nome}</option>`)
    .join('');

  await Promise.all([
    loadDashboardKPIs(),
    loadDashboardAppointments(),
    loadScheduleBlocks(),
    loadAdminServices(),
    loadAdminBusinessHours()
  ]);
}

function switchDashboardTab(tabName) {
  document.querySelectorAll('.dash-pane').forEach((el) => el.classList.add('hidden'));
  document.getElementById(`dash-content-${tabName}`).classList.remove('hidden');

  document.querySelectorAll('.dash-tab').forEach((btn) => {
    btn.classList.remove('bg-[#D4AF37]', 'text-black');
    btn.classList.add('bg-zinc-900', 'text-zinc-300');
  });
  event.target.classList.remove('bg-zinc-900', 'text-zinc-300');
  event.target.classList.add('bg-[#D4AF37]', 'text-black');
}

async function loadDashboardKPIs() {
  const isAdmin = AppState.currentProfile.role === 'admin';
  let query = supabaseClient.from('appointments').select('*').neq('status', 'cancelado');

  if (!isAdmin) {
    query = query.eq('barber_id', AppState.currentProfile.id);
  }

  const { data } = await query;
  const appts = data || [];
  const today = new Date().toISOString().split('T')[0];

  const todayAppts = appts.filter((a) => a.data === today);
  const faturamentoHoje = todayAppts.reduce((sum, a) => sum + Number(a.valor_total), 0);
  const faturamentoTotal = appts.reduce((sum, a) => sum + Number(a.valor_total), 0);

  document.getElementById('dashboard-kpis').innerHTML = `
    <div class="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
      <p class="text-xs text-zinc-400">Atendimentos Hoje</p>
      <p class="font-display text-2xl font-bold text-white mt-1">${todayAppts.length}</p>
    </div>
    <div class="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
      <p class="text-xs text-zinc-400">Faturamento Hoje</p>
      <p class="font-display text-2xl font-bold text-[#D4AF37] mt-1">${formatCurrency(faturamentoHoje)}</p>
    </div>
    <div class="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
      <p class="text-xs text-zinc-400">Total de Reservas</p>
      <p class="font-display text-2xl font-bold text-white mt-1">${appts.length}</p>
    </div>
    <div class="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
      <p class="text-xs text-zinc-400">Faturamento Acumulado</p>
      <p class="font-display text-2xl font-bold text-[#D4AF37] mt-1">${formatCurrency(faturamentoTotal)}</p>
    </div>
  `;
}

async function loadDashboardAppointments() {
  const isAdmin = AppState.currentProfile.role === 'admin';
  const dateFilter = document.getElementById('filter-dash-date').value;

  let query = supabaseClient
    .from('appointments')
    .select('*, profiles(nome)')
    .order('hora_inicio', { ascending: true });

  if (dateFilter) query = query.eq('data', dateFilter);
  if (!isAdmin) query = query.eq('barber_id', AppState.currentProfile.id);

  const { data } = await query;
  const list = document.getElementById('dash-appointments-list');

  if (!data || data.length === 0) {
    list.innerHTML = '<p class="text-xs text-zinc-500">Nenhum agendamento encontrado para esta data.</p>';
    return;
  }

  list.innerHTML = data
    .map(
      (a) => `
      <div class="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2">
            <span class="px-2 py-0.5 rounded bg-[#D4AF37] text-black font-bold text-xs">${a.hora_inicio.slice(0, 5)}</span>
            <strong class="text-white text-sm">${a.cliente_nome}</strong>
            <span class="text-xs text-zinc-400">(${a.cliente_whatsapp})</span>
          </div>
          <p class="text-xs text-zinc-400 mt-1">
            Profissional: <strong class="text-zinc-200">${a.profiles?.nome || '-'}</strong> •
            Serviços: ${(a.servicos_json || []).map((s) => s.nome).join(', ')} (${a.duracao_total_min} min)
          </p>
        </div>
        <div class="flex items-center gap-2">
          <span class="font-bold text-sm text-[#D4AF37] mr-2">${formatCurrency(a.valor_total)}</span>
          <button onclick="updateAppointmentStatus('${a.id}', 'concluido')" class="px-2.5 py-1.5 rounded bg-emerald-950 border border-emerald-700 text-emerald-300 text-xs">Concluir</button>
          <button onclick="updateAppointmentStatus('${a.id}', 'cancelado')" class="px-2.5 py-1.5 rounded bg-red-950 border border-red-800 text-red-300 text-xs">Cancelar</button>
        </div>
      </div>`
    )
    .join('');
}

async function updateAppointmentStatus(id, status) {
  const { error } = await supabaseClient.from('appointments').update({ status }).eq('id', id);
  if (error) {
    showToast(error.message, true);
    return;
  }
  showToast(`Status atualizado para ${status}.`);
  await Promise.all([loadDashboardAppointments(), loadDashboardKPIs(), refreshAvailableSlots()]);
}

// BLOQUEIOS DE AGENDA
function toggleBlockHoursInputs() {
  const fullDay = document.getElementById('block-full-day').checked;
  document.getElementById('block-hours-range').classList.toggle('hidden', fullDay);
}

async function createScheduleBlock(event) {
  event.preventDefault();
  const isAdmin = AppState.currentProfile.role === 'admin';
  const barberId = isAdmin
    ? document.getElementById('block-barber-id').value
    : AppState.currentProfile.id;

  const diaInteiro = document.getElementById('block-full-day').checked;
  const payload = {
    barber_id: barberId,
    data: document.getElementById('block-date').value,
    dia_inteiro: diaInteiro,
    hora_inicio: diaInteiro ? null : document.getElementById('block-start').value,
    hora_fim: diaInteiro ? null : document.getElementById('block-end').value,
    motivo: document.getElementById('block-reason').value
  };

  const { error } = await supabaseClient.from('schedule_blocks').insert([payload]);
  if (error) {
    showToast(error.message, true);
    return;
  }
  showToast('Bloqueio registrado na agenda!');
  await Promise.all([loadScheduleBlocks(), refreshAvailableSlots()]);
}

async function loadScheduleBlocks() {
  const isAdmin = AppState.currentProfile.role === 'admin';
  let query = supabaseClient.from('schedule_blocks').select('*, profiles(nome)').order('data', { ascending: true });
  if (!isAdmin) query = query.eq('barber_id', AppState.currentProfile.id);

  const { data } = await query;
  const container = document.getElementById('dash-blocks-list');

  if (!data || data.length === 0) {
    container.innerHTML = '<p class="text-xs text-zinc-500">Nenhum bloqueio ativo.</p>';
    return;
  }

  container.innerHTML = data
    .map(
      (b) => `
      <div class="p-3 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between text-xs">
        <div>
          <strong class="text-white">${b.data.split('-').reverse().join('/')}</strong>
          <span class="text-zinc-400"> • ${b.profiles?.nome || ''}</span>
          <p class="text-[#D4AF37]">${b.dia_inteiro ? 'Dia Inteiro' : `${b.hora_inicio?.slice(0, 5)} às ${b.hora_fim?.slice(0, 5)}`} (${b.motivo})</p>
        </div>
        <button onclick="deleteScheduleBlock('${b.id}')" class="text-red-400 hover:underline">Remover</button>
      </div>`
    )
    .join('');
}

async function deleteScheduleBlock(id) {
  await supabaseClient.from('schedule_blocks').delete().eq('id', id);
  showToast('Bloqueio removido.');
  await Promise.all([loadScheduleBlocks(), refreshAvailableSlots()]);
}

// GESTÃO DE SERVIÇOS (ADMIN)
async function loadAdminServices() {
  if (AppState.currentProfile.role !== 'admin') return;
  const { data } = await supabaseClient.from('services').select('*').order('nome');
  const container = document.getElementById('admin-services-list');

  container.innerHTML = (data || [])
    .map(
      (s) => `
      <div class="p-3 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between gap-3 text-xs">
        <div>
          <strong class="text-white">${s.nome}</strong>
          <span class="text-zinc-400"> • ${s.duracao_min} min • ${formatCurrency(s.preco)}</span>
          <span class="ml-2 px-2 py-0.5 rounded text-[10px] ${s.ativo ? 'bg-emerald-950 text-emerald-300' : 'bg-zinc-800 text-zinc-400'}">
            ${s.ativo ? 'Ativo' : 'Inativo'}
          </span>
        </div>
        <button onclick="toggleServiceStatus('${s.id}', ${!s.ativo})" class="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-[#D4AF37]">
          ${s.ativo ? 'Desativar' : 'Ativar'}
        </button>
      </div>`
    )
    .join('');
}

async function saveServiceAdmin(event) {
  event.preventDefault();
  const payload = {
    nome: document.getElementById('srv-nome').value.trim(),
    descricao: document.getElementById('srv-desc').value.trim(),
    preco: Number(document.getElementById('srv-preco').value),
    duracao_min: Number(document.getElementById('srv-duracao').value),
    ativo: true
  };

  const { error } = await supabaseClient.from('services').insert([payload]);
  if (error) {
    showToast(error.message, true);
    return;
  }

  event.target.reset();
  showToast('Serviço cadastrado com sucesso!');
  await Promise.all([loadAdminServices(), fetchPublicServices()]);
}

async function toggleServiceStatus(id, novoStatus) {
  await supabaseClient.from('services').update({ ativo: novoStatus }).eq('id', id);
  showToast('Status do serviço atualizado.');
  await Promise.all([loadAdminServices(), fetchPublicServices()]);
}

// HORÁRIOS DE FUNCIONAMENTO (ADMIN)
async function loadAdminBusinessHours() {
  if (AppState.currentProfile.role !== 'admin') return;
  const dias = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const { data } = await supabaseClient.from('business_hours').select('*').order('dia_semana');
  const container = document.getElementById('admin-hours-list');

  if (!data || data.length === 0) {
    container.innerHTML = '<p class="text-xs text-zinc-400">Popule a tabela business_hours (0 a 6) no SQL Editor para editar aqui.</p>';
    return;
  }

  container.innerHTML = data
    .map(
      (h) => `
      <div class="p-3 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs">
        <strong class="text-white w-24">${dias[h.dia_semana]}</strong>
        <span class="text-zinc-400">Manhã: ${h.abertura_manha.slice(0, 5)}–${h.fechamento_manha.slice(0, 5)} | Tarde: ${h.abertura_tarde.slice(0, 5)}–${h.fechamento_tarde.slice(0, 5)}</span>
        <button onclick="toggleDayOpen(${h.dia_semana}, ${!h.aberto})" class="px-3 py-1 rounded ${h.aberto ? 'bg-emerald-950 text-emerald-300' : 'bg-red-950 text-red-300'}">
          ${h.aberto ? 'Aberto' : 'Fechado'}
        </button>
      </div>`
    )
    .join('');
}

async function toggleDayOpen(diaSemana, aberto) {
  await supabaseClient.from('business_hours').update({ aberto }).eq('dia_semana', diaSemana);
  showToast('Funcionamento atualizado.');
  await Promise.all([loadAdminBusinessHours(), fetchBusinessHours(), refreshAvailableSlots()]);
}
