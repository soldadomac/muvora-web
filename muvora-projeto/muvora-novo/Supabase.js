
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
      // No navegador, use o localStorage nativo para manter o verificador PKCE
      // entre a saída para o Google e o retorno ao mesmo domínio.
      storage: Platform.OS === 'web' && typeof window !== 'undefined'
        ? window.localStorage
        : AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);
