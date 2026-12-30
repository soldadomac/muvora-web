
import AsyncStorage from '@react-native-async-storage/async-storage';

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://mosofmzjphwiogzxrpiq.supabase.co';

const SUPABASE_ANON_KEY = 'sb_publishable_Ujj0VLco18fBfmZxztWWhA_MxHj-yNO';

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      experimental: { passkey: true },
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);
