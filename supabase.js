// Configuração central do Supabase e constantes da Barbearia Carrara 4.0
const SUPABASE_URL = 'https://hizhnepznzqyuacuedou.supabase.co/rest/v1/';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhpemhuZXB6bnpxeXVhY3VlZG91Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyMTYxNjAsImV4cCI6MjExMTc5MjE2MH0.iihmpp-ReeUF_K9C3H9YPDqzGo-7OZaGohpo9zlAzbU';

// WhatsApp oficial da Barbearia Carrara 4.0 (formato internacional sem símbolos)
const BARBERSHOP_WHATSAPP = '5584991860544';

// Inicializa o cliente oficial Supabase JS
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Estado global compartilhado entre os módulos
const AppState = {
  currentUser: null,
  currentProfile: null,
  barbers: [],
  services: [],
  businessHours: [],
  selectedBarberId: null,
  selectedServiceIds: [],
  selectedDate: null,
  selectedSlot: null
};

// Utilitários globais de formatação e UI
function formatCurrency(value) {
  return Number(value || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}

function showToast(message, isError = false) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.className = `fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-2xl text-xs font-semibold border ${
    isError
      ? 'bg-red-950 border-red-600 text-red-100'
      : 'bg-zinc-900 border-[#D4AF37] text-white'
  }`;
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 4000);
}

// Conversão de horários HH:MM <-> minutos
function timeToMinutes(timeStr) {
  if (!timeStr) return 0;
  const [h, m] = timeStr.slice(0, 5).split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(totalMinutes) {
  const h = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const m = String(totalMinutes % 60).padStart(2, '0');
  return `${h}:${m}`;
}
