// Lógica pública: carregamento do catálogo, algoritmo de blocos de 30min e WhatsApp

document.addEventListener('DOMContentLoaded', async () => {
  if (window.lucide) lucide.createIcons();

  // Define data mínima como hoje
  const dateInput = document.getElementById('booking-date');
  const today = new Date().toISOString().split('T')[0];
  dateInput.min = today;
  dateInput.value = today;
  AppState.selectedDate = today;

  dateInput.addEventListener('change', (e) => {
    AppState.selectedDate = e.target.value;
    AppState.selectedSlot = null;
    refreshAvailableSlots();
  });

  await Promise.all([
    fetchPublicBarbers(),
    fetchPublicServices(),
    fetchBusinessHours(),
    checkExistingSession()
  ]);

  refreshAvailableSlots();
});

async function fetchPublicBarbers() {
  const { data, error } = await supabaseClient
    .from('profiles')
    .select('*')
    .eq('ativo', true)
    .order('nome');

  if (error) {
    console.error('Erro ao carregar barbeiros:', error.message);
    return;
  }

  AppState.barbers = data || [];
  if (AppState.barbers.length > 0 && !AppState.selectedBarberId) {
    AppState.selectedBarberId = AppState.barbers[0].id;
  }

  // Renderiza na seção Equipe
  const teamGrid = document.getElementById('public-barbers-grid');
  teamGrid.innerHTML = AppState.barbers
    .map(
      (b) => `
      <div class="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex items-center gap-4">
        <img src="${b.foto_url || 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=300&q=80'}" alt="${b.nome}" class="w-16 h-16 rounded-full object-cover border-2 border-[#D4AF37]" />
        <div>
          <h3 class="font-display font-bold text-white text-base">${b.nome}</h3>
          <p class="text-xs text-[#D4AF37] mt-0.5">${b.especialidades || 'Barbeiro Profissional'}</p>
        </div>
      </div>`
    )
    .join('');

  // Renderiza seletor no formulário de agendamento
  const bookingBarbers = document.getElementById('booking-barbers-list');
  bookingBarbers.innerHTML = AppState.barbers
    .map(
      (b) => `
      <button type="button" onclick="selectBookingBarber('${b.id}')"
        class="selectable-card ${AppState.selectedBarberId === b.id ? 'selected' : ''} flex items-center gap-3 p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-left">
        <img src="${b.foto_url || 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=200&q=80'}" class="w-10 h-10 rounded-full object-cover border border-[#D4AF37]" />
        <div>
          <p class="text-sm font-semibold text-white">${b.nome}</p>
          <p class="text-[11px] text-zinc-400">${b.especialidades || 'Especialista'}</p>
        </div>
      </button>`
    )
    .join('');
}

async function fetchPublicServices() {
  const { data, error } = await supabaseClient
    .from('services')
    .select('*')
    .eq('ativo', true)
    .order('preco', { ascending: true });

  if (error) {
    console.error('Erro ao carregar serviços:', error.message);
    return;
  }

  AppState.services = data || [];

  // Renderiza vitrine pública
  const publicGrid = document.getElementById('public-services-grid');
  publicGrid.innerHTML = AppState.services
    .map(
      (s) => `
      <div class="bg-[#121216] border border-zinc-800 hover:border-[#D4AF37]/60 rounded-2xl p-6 flex flex-col justify-between transition">
        <div>
          <div class="flex items-start justify-between gap-2">
            <h3 class="font-display font-bold text-white text-lg">${s.nome}</h3>
            <span class="px-2.5 py-1 rounded-md bg-[#D4AF37]/15 text-[#D4AF37] font-bold text-sm">${formatCurrency(s.preco)}</span>
          </div>
          <p class="text-xs text-zinc-400 mt-2 leading-relaxed">${s.descricao || 'Atendimento padrão Carrara 4.0.'}</p>
        </div>
        <div class="mt-5 pt-4 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400">
          <span>Duração: <strong class="text-zinc-200">${s.duracao_min} min</strong></span>
          <a href="#agendar" onclick="preselectService('${s.id}')" class="text-[#D4AF37] font-semibold hover:underline">Agendar →</a>
        </div>
      </div>`
    )
    .join('');

  renderBookingServices();
}

function renderBookingServices() {
  const container = document.getElementById('booking-services-list');
  container.innerHTML = AppState.services
    .map((s) => {
      const isSelected = AppState.selectedServiceIds.includes(s.id);
      return `
      <button type="button" onclick="toggleBookingService('${s.id}')"
        class="selectable-card ${isSelected ? 'selected' : ''} p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between text-left">
        <div>
          <p class="text-sm font-semibold text-white">${s.nome}</p>
          <p class="text-xs text-zinc-400">${s.duracao_min} min (${s.duracao_min / 30} vaga${s.duracao_min > 30 ? 's' : ''})</p>
        </div>
        <span class="font-bold text-sm text-[#D4AF37]">${formatCurrency(s.preco)}</span>
      </button>`;
    })
    .join('');

  updateBookingSummary();
}

async function fetchBusinessHours() {
  const { data } = await supabaseClient.from('business_hours').select('*').order('dia_semana');
  AppState.businessHours = data || [];
}

function selectBookingBarber(barberId) {
  AppState.selectedBarberId = barberId;
  AppState.selectedSlot = null;
  fetchPublicBarbers();
  refreshAvailableSlots();
}

function preselectService(serviceId) {
  if (!AppState.selectedServiceIds.includes(serviceId)) {
    AppState.selectedServiceIds.push(serviceId);
  }
  renderBookingServices();
  refreshAvailableSlots();
}

function toggleBookingService(serviceId) {
  const idx = AppState.selectedServiceIds.indexOf(serviceId);
  if (idx >= 0) {
    AppState.selectedServiceIds.splice(idx, 1);
  } else {
    AppState.selectedServiceIds.push(serviceId);
  }
  AppState.selectedSlot = null;
  renderBookingServices();
  refreshAvailableSlots();
}

function getSelectedServicesTotals() {
  const chosen = AppState.services.filter((s) => AppState.selectedServiceIds.includes(s.id));
  const totalDuration = chosen.reduce((acc, s) => acc + s.duracao_min, 0);
  const totalPrice = chosen.reduce((acc, s) => acc + Number(s.preco), 0);
  return { chosen, totalDuration, totalPrice, slotsNeeded: Math.max(1, totalDuration / 30) };
}

function updateBookingSummary() {
  const { totalDuration, totalPrice, slotsNeeded } = getSelectedServicesTotals();
  document.getElementById('summary-duration').textContent =
    totalDuration > 0 ? `${totalDuration} min (${slotsNeeded} vaga${slotsNeeded > 1 ? 's' : ''})` : '0 min';
  document.getElementById('summary-total').textContent = formatCurrency(totalPrice);
}

// ALGORITMO DE HORÁRIOS DISPONÍVEIS EM BLOCOS DE 30 MINUTOS
async function refreshAvailableSlots() {
  const grid = document.getElementById('booking-slots-grid');
  const hint = document.getElementById('business-hours-hint');
  const { totalDuration } = getSelectedServicesTotals();

  if (!AppState.selectedBarberId || !AppState.selectedDate) return;

  if (totalDuration === 0) {
    grid.innerHTML = '<p class="col-span-full text-xs text-zinc-400">Selecione ao menos 1 serviço para calcular os blocos disponíveis.</p>';
    return;
  }

  grid.innerHTML = '<p class="col-span-full text-xs text-zinc-500">Verificando agenda em tempo real...</p>';

  // Descobre dia da semana (0=Dom..6=Sáb)
  const [y, m, d] = AppState.selectedDate.split('-').map(Number);
  const dayOfWeek = new Date(y, m - 1, d).getDay();

  // Horário de funcionamento (usa configuração do banco ou padrão Ter-Sáb)
  const dayRule = AppState.businessHours.find((h) => h.dia_semana === dayOfWeek) || {
    aberto: dayOfWeek >= 2 && dayOfWeek <= 6,
    abertura_manha: '08:00',
    fechamento_manha: '12:00',
    abertura_tarde: '14:00',
    fechamento_tarde: '20:00'
  };

  if (!dayRule.aberto) {
    hint.textContent = 'Barbearia fechada nesta data.';
    grid.innerHTML = '<p class="col-span-full text-xs text-red-400">Não há atendimento neste dia da semana.</p>';
    return;
  }

  hint.textContent = `Expediente: ${dayRule.abertura_manha.slice(0, 5)}–${dayRule.fechamento_manha.slice(0, 5)} e ${dayRule.abertura_tarde.slice(0, 5)}–${dayRule.fechamento_tarde.slice(0, 5)}`;

  // Busca agendamentos ativos e bloqueios do barbeiro na data
  const [{ data: existingAppts }, { data: blocks }] = await Promise.all([
    supabaseClient
      .from('appointments')
      .select('hora_inicio, duracao_total_min')
      .eq('barber_id', AppState.selectedBarberId)
      .eq('data', AppState.selectedDate)
      .neq('status', 'cancelado'),
    supabaseClient
      .from('schedule_blocks')
      .select('*')
      .eq('barber_id', AppState.selectedBarberId)
      .eq('data', AppState.selectedDate)
  ]);

  if ((blocks || []).some((b) => b.dia_inteiro)) {
    grid.innerHTML = '<p class="col-span-full text-xs text-amber-400">Profissional indisponível nesta data.</p>';
    return;
  }

  // Gera todos os blocos de 30 min dos turnos manhã e tarde
  const candidateStarts = [];
  const shifts = [
    [timeToMinutes(dayRule.abertura_manha), timeToMinutes(dayRule.fechamento_manha)],
    [timeToMinutes(dayRule.abertura_tarde), timeToMinutes(dayRule.fechamento_tarde)]
  ];

  shifts.forEach(([startMin, endMin]) => {
    for (let t = startMin; t + totalDuration <= endMin; t += 30) {
      candidateStarts.push(t);
    }
  });

  // Filtra intervalos que colidem com agendamentos ou bloqueios parciais
  const now = new Date();
  const isToday = AppState.selectedDate === now.toISOString().split('T')[0];
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const availableSlots = candidateStarts.filter((slotStart) => {
    const slotEnd = slotStart + totalDuration;

    if (isToday && slotStart <= currentMinutes + 15) return false;

    const collidesAppt = (existingAppts || []).some((appt) => {
      const aStart = timeToMinutes(appt.hora_inicio);
      const aEnd = aStart + appt.duracao_total_min;
      return slotStart < aEnd && slotEnd > aStart;
    });
    if (collidesAppt) return false;

    const collidesBlock = (blocks || []).some((blk) => {
      const bStart = timeToMinutes(blk.hora_inicio);
      const bEnd = timeToMinutes(blk.hora_fim);
      return slotStart < bEnd && slotEnd > bStart;
    });
    return !collidesBlock;
  });

  if (availableSlots.length === 0) {
    grid.innerHTML = '<p class="col-span-full text-xs text-zinc-400">Nenhum bloco consecutivo livre para esta duração.</p>';
    return;
  }

  grid.innerHTML = availableSlots
    .map((min) => {
      const label = minutesToTime(min);
      const selectedClass = AppState.selectedSlot === label ? 'selected' : '';
      return `
      <button type="button" onclick="selectTimeSlot('${label}')"
        class="slot-btn ${selectedClass} py-2.5 px-3 rounded-lg bg-zinc-950 border border-zinc-700 hover:border-[#D4AF37] text-xs font-medium text-zinc-200 transition">
        ${label}
      </button>`;
    })
    .join('');
}

function selectTimeSlot(timeStr) {
  AppState.selectedSlot = timeStr;
  refreshAvailableSlots();
}

// GRAVA NO SUPABASE E ABRE WHATSAPP COM COMPROVANTE FORMATADO
async function submitBooking() {
  const nome = document.getElementById('client-name').value.trim();
  const whatsapp = document.getElementById('client-whatsapp').value.trim();
  const email = document.getElementById('client-email').value.trim();
  const { chosen, totalDuration, totalPrice } = getSelectedServicesTotals();

  if (!AppState.selectedBarberId || chosen.length === 0 || !AppState.selectedDate || !AppState.selectedSlot) {
    showToast('Selecione barbeiro, serviços, data e horário.', true);
    return;
  }
  if (!nome || !whatsapp) {
    showToast('Preencha seu nome e WhatsApp para confirmar.', true);
    return;
  }

  const btn = document.getElementById('btn-confirm-booking');
  btn.disabled = true;
  btn.textContent = 'Salvando reserva...';

  try {
    const payload = {
      barber_id: AppState.selectedBarberId,
      cliente_nome: nome,
      cliente_whatsapp: whatsapp.replace(/\D/g, ''),
      cliente_email: email || null,
      data: AppState.selectedDate,
      hora_inicio: AppState.selectedSlot,
      duracao_total_min: totalDuration,
      valor_total: totalPrice,
      servicos_json: chosen.map((s) => ({ id: s.id, nome: s.nome, preco: s.preco, duracao_min: s.duracao_min })),
      status: 'confirmado'
    };

    const { error } = await supabaseClient.from('appointments').insert([payload]);
    if (error) throw error;

    const barber = AppState.barbers.find((b) => b.id === AppState.selectedBarberId);
    const servicesNames = chosen.map((s) => `• ${s.nome} (${formatCurrency(s.preco)})`).join('\n');
    const dateBr = AppState.selectedDate.split('-').reverse().join('/');

    const waMessage =
      `Olá, *Barbearia Carrara 4.0*! Acabei de realizar um agendamento online:\n\n` +
      `*Cliente:* ${nome}\n` +
      `*Profissional:* ${barber ? barber.nome : 'Equipe'}\n` +
      `*Data:* ${dateBr} às *${AppState.selectedSlot}*\n` +
      `*Serviços:*\n${servicesNames}\n` +
      `*Duração Total:* ${totalDuration} min\n` +
      `*Valor Total:* ${formatCurrency(totalPrice)}`;

    const waUrl = `https://wa.me/${BARBERSHOP_WHATSAPP}?text=${encodeURIComponent(waMessage)}`;

    showToast('Agendamento confirmado! Redirecionando para o WhatsApp...');
    AppState.selectedSlot = null;
    await refreshAvailableSlots();

    window.open(waUrl, '_blank');
  } catch (err) {
    showToast(`Erro ao agendar: ${err.message}`, true);
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i data-lucide="check-circle" class="w-4 h-4"></i> Confirmar Agendamento';
    if (window.lucide) lucide.createIcons();
  }
}

async function lookupClientAppointments() {
  const rawPhone = document.getElementById('lookup-whatsapp').value.replace(/\D/g, '');
  const resultBox = document.getElementById('client-appointments-result');

  if (rawPhone.length < 8) {
    showToast('Informe um número de WhatsApp válido.', true);
    return;
  }

  const { data, error } = await supabaseClient
    .from('appointments')
    .select('*, profiles(nome)')
    .ilike('cliente_whatsapp', `%${rawPhone}%`)
    .order('data', { ascending: false });

  if (error || !data || data.length === 0) {
    resultBox.innerHTML = '<p class="text-xs text-zinc-500">Nenhum agendamento encontrado para este número.</p>';
    return;
  }

  resultBox.innerHTML = data
    .map(
      (a) => `
      <div class="p-3 rounded-xl bg-zinc-950 border border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div>
          <strong class="text-white">${a.data.split('-').reverse().join('/')} às ${a.hora_inicio.slice(0, 5)}</strong>
          <span class="text-zinc-400"> • Barbeiro: ${a.profiles?.nome || '-'}</span>
          <p class="text-zinc-400 mt-0.5">${(a.servicos_json || []).map((s) => s.nome).join(', ')}</p>
        </div>
        <div class="text-right">
          <span class="font-bold text-[#D4AF37] block">${formatCurrency(a.valor_total)}</span>
          <span class="uppercase text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">${a.status}</span>
        </div>
      </div>`
    )
    .join('');
}
