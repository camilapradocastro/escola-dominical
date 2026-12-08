// Configuração do Supabase
const SUPABASE_URL = "https://nhopmqcvktstgsjojhcj.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_amJXpNSx9LwmGf75V0aVuA_SqEfelhN";

// Inicializar conexão
const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);