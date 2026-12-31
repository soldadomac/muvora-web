import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://mosofmzjphwiogzxrpiq.supabase.co';

const SUPABASE_ANON_KEY = 'sb_publishable_Ujj0VLco18fBfmZxztWWhA_MxHj-yNO';

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      experimental: { passkey: true },
      // PKCE é obrigatório porque o retorno web troca o parâmetro ?code por sessão.
      flowType: 'pkce',
      // No navegador, mantenha o verificador PKCE entre a ida ao Google e o retorno.
      storage: Platform.OS === 'web' && typeof window !== 'undefined'
        ? window.localStorage
        : AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);
