import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, ScrollView, Pressable,
  StyleSheet, SafeAreaView, StatusBar, Alert, Image, Linking, Platform
} from 'react-native';

import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { VideoView, useVideoPlayer } from 'expo-video';
import { supabase } from './Supabase.js';

const C = {
  bg: '#101820', card: '#1C2A34', border: '#2B3B46',
  green: '#16B8A6', white: '#FFFFFF', muted: '#9BAAB5',
  darkGreen: '#16443F', gold: '#F2C66D'
};

function formatCurrencyInput(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) return '';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency', currency: 'BRL'
  }).format(Number(digits) / 100);
}
function base64ToUint8Array(base64) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = String(base64 || '').replace(/[^A-Za-z0-9+/]/g, '');
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  const outputLength = Math.floor(clean.length * 3 / 4) - padding;
  const bytes = new Uint8Array(Math.max(0, outputLength));
  let buffer = 0;
  let bits = 0;
  let offset = 0;
  for (let i = 0; i < clean.length; i++) {
    const value = alphabet.indexOf(clean[i]);
    if (value < 0) continue;
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      if (offset < bytes.length) bytes[offset++] = (buffer >> bits) & 0xff;
    }
  }
  return bytes;
}
function normalizeWhatsApp(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (!digits) return '';
  if (!digits.startsWith('55')) digits = `55${digits}`;
  return digits;
}

function getPublicLocation(product) {
  const neighborhood = product?.addressNeighborhood ||
    product?.address?.neighborhood || '';
  const city = product?.addressCity || product?.address?.city || '';
  const state = product?.addressState || product?.address?.state || '';

  const parts = [];
  if (neighborhood.trim()) parts.push(neighborhood.trim());

  const cityState = [city.trim(), state.trim()].filter(Boolean).join(' - ');
  if (cityState) parts.push(cityState);

  return parts.join(', ') || product?.location || '';
}

function buildPublicLocation(neighborhood, city, state) {
  const parts = [];
  if (neighborhood.trim()) parts.push(neighborhood.trim());

  const cityState = [city.trim(), state.trim()].filter(Boolean).join(' - ');
  if (cityState) parts.push(cityState);

  return parts.join(', ');
}

function AdVideoPreview({ uri, style }) {
  const player = useVideoPlayer(uri, player => {
    player.loop = true;
  });

  return (
    <VideoView
      player={player}
      style={style}
      nativeControls
      contentFit="contain"
    />
  );
}

const groups = [
  { id: 'marketplace', name: 'Marketplace', icon: '🛍️', desc: 'Produtos novos e usados' },
  { id: 'services', name: 'Serviços', icon: '🛠️', desc: 'Profissionais e empresas' },
  { id: 'delivery', name: 'Delivery', icon: '🍔', desc: 'Restaurantes e alimentação' },
  { id: 'realestate', name: 'Imóveis', icon: '🏠', desc: 'Casas, apartamentos e terrenos' },
  { id: 'vehicles', name: 'Veículos', icon: '🚗', desc: 'Carros, motos e utilitários' },
  { id: 'travel', name: 'Viagens', icon: '✈️', desc: 'Destinos, hotéis e passeios' },
  { id: 'community', name: 'Comunidade', icon: '👥', desc: 'Pessoas, grupos e publicações' },
  { id: 'wallet', name: 'Carteira', icon: '💳', desc: 'Pagamentos e movimentações' }
];

const marketplaceCategories = [
  {
    name: 'Eletrônicos', icon: '📱',
    subcategories: ['Celulares', 'Computadores', 'Notebooks', 'Tablets', 'Televisores', 'Videogames', 'Câmeras', 'Acessórios', 'Áudio e som', 'Informática']
  },
  {
    name: 'Casa e móveis', icon: '🛋️',
    subcategories: ['Sofás', 'Camas', 'Guarda-roupas', 'Mesas', 'Cadeiras', 'Eletrodomésticos', 'Decoração', 'Cozinha', 'Jardim']
  },
  {
    name: 'Moda e acessórios', icon: '👕',
    subcategories: ['Roupas femininas', 'Roupas masculinas', 'Roupas infantis', 'Calçados', 'Bolsas', 'Relógios', 'Joias e bijuterias']
  },
  {
    name: 'Veículos e peças', icon: '🚗',
    subcategories: ['Carros', 'Motos', 'Caminhões', 'Utilitários', 'Peças automotivas', 'Pneus', 'Acessórios']
  },
  {
    name: 'Imóveis', icon: '🏠',
    subcategories: [
      'Casas', 'Apartamentos', 'Terrenos', 'Sítios e chácaras',
      'Imóveis comerciais', 'Kitnets', 'Fazendas'
    ]
  },
  {
    name: 'Esportes e lazer', icon: '⚽',
    subcategories: ['Bicicletas', 'Academia', 'Futebol', 'Pesca', 'Camping', 'Instrumentos musicais']
  },
  {
    name: 'Beleza e cuidados', icon: '💄',
    subcategories: ['Perfumes', 'Maquiagem', 'Cosméticos', 'Cabelo', 'Cuidados pessoais']
  },
  {
    name: 'Bebês e crianças', icon: '🧸',
    subcategories: ['Roupas infantis', 'Brinquedos', 'Carrinhos', 'Móveis infantis', 'Acessórios para bebês']
  },
  {
    name: 'Agro e ferramentas', icon: '🌱',
    subcategories: ['Máquinas agrícolas', 'Ferramentas', 'Equipamentos', 'Jardinagem', 'Produtos agropecuários']
  },
  {
    name: 'Pets', icon: '🐶',
    subcategories: ['Cães', 'Gatos', 'Rações', 'Acessórios', 'Aquários', 'Produtos para animais']
  },
  {
    name: 'Outros produtos', icon: '📦',
    subcategories: ['Livros', 'Material escolar', 'Colecionáveis', 'Artesanato', 'Outros']
  }
];

const subcategoryIcons = {
  Celulares: '📱', Computadores: '🖥️', Notebooks: '💻',
  Tablets: '📲', Televisores: '📺', Videogames: '🎮',
  Câmeras: '📷', Acessórios: '🎧', 'Áudio e som': '🔊',
  Informática: '⌨️', Sofás: '🛋️', Camas: '🛏️',
  'Guarda-roupas': '🚪', Mesas: '🪑', Cadeiras: '💺',
  Eletrodomésticos: '🧺', Decoração: '🖼️', Cozinha: '🍳',
  Jardim: '🪴', 'Roupas femininas': '👗',
  'Roupas masculinas': '👔', 'Roupas infantis': '🧒',
  Calçados: '👟', Bolsas: '👜', Relógios: '⌚',
  'Joias e bijuterias': '💍', Carros: '🚗', Motos: '🏍️',
  Caminhões: '🚚', Utilitários: '🚐',
  'Peças automotivas': '⚙️', Pneus: '🛞',
  Bicicletas: '🚲', Academia: '🏋️', Futebol: '⚽',
  Pesca: '🎣', Camping: '⛺',
  'Instrumentos musicais': '🎸', Perfumes: '🧴',
  Maquiagem: '💄', Cosméticos: '🧼', Cabelo: '💇',
  'Cuidados pessoais': '🪥', Brinquedos: '🧸',
  Carrinhos: '🚼', 'Móveis infantis': '🛏️',
  'Acessórios para bebês': '🍼', 'Máquinas agrícolas': '🚜',
  Ferramentas: '🔨', Equipamentos: '🧰',
  Jardinagem: '🌻', 'Produtos agropecuários': '🌾',
  Cães: '🐶', Gatos: '🐱', Rações: '🦴',
  Aquários: '🐠', 'Produtos para animais': '🐾',
  Livros: '📚', 'Material escolar': '✏️',
  Colecionáveis: '🏆', Artesanato: '🧶', Outros: '📦',
  Casas: '🏡', Apartamentos: '🏢', Terrenos: '🌳',
  'Sítios e chácaras': '🌾', 'Imóveis comerciais': '🏬',
  Kitnets: '🏠', Fazendas: '🚜'
};

const propertyPurposes = ['Venda', 'Aluguel', 'Temporada'];

const propertyTypes = [
  'Casas', 'Apartamentos', 'Terrenos', 'Sítios e chácaras',
  'Imóveis comerciais', 'Kitnets', 'Fazendas'
];

const initialProducts = [
  {
    id: 1, title: 'Smartphone', category: 'Eletrônicos',
    subcategory: 'Celulares', price: 'R$ 1.200,00',
    seller: 'Loja Exemplo', type: 'Loja', icon: '📱',
    description: 'Produto demonstrativo da MUVORA.',
    images: [], condition: 'Novo', location: 'Porto Velho - RO'
  },
  {
    id: 2, title: 'Sofá de 3 lugares', category: 'Casa e móveis',
    subcategory: 'Sofás', price: 'R$ 850,00',
    seller: 'Vendedor Exemplo', type: 'Pessoa física',
    icon: '🛋️', description: 'Anúncio demonstrativo.',
    images: [], condition: 'Usado', location: 'Porto Velho - RO'
  },
  {
    id: 3, title: 'Notebook', category: 'Eletrônicos',
    subcategory: 'Notebooks', price: 'R$ 2.400,00',
    seller: 'Loja Exemplo', type: 'Loja', icon: '💻',
    description: 'Produto demonstrativo da MUVORA.',
    images: [], condition: 'Novo', location: 'Porto Velho - RO'
  }
];

const initialAds = [
  {
    id: 'demo1', title: 'Sua marca em destaque',
    description: 'Divulgue seus produtos e alcance novos clientes.',
    advertiser: 'MUVORA', format: 'Imagem', icon: '📣',
    plan: 'Destaque', status: 'Demonstrativo', color: '#16443F'
  },
  {
    id: 'demo2', title: 'Mostre o que sua empresa oferece',
    description: 'Apresente seus serviços para mais pessoas.',
    advertiser: 'Empresa Exemplo', format: 'Vídeo',
    icon: '🎬', plan: 'Premium', status: 'Demonstrativo',
    color: '#263C55'
  },
  {
    id: 'demo3', title: 'Venda mais na MUVORA',
    description: 'Dê visibilidade aos seus produtos e negócios.',
    advertiser: 'Loja Exemplo', format: 'Imagem',
    icon: '🛍️', plan: 'Básico', status: 'Demonstrativo',
    color: '#493A28'
  }
];

const plans = [
  { name: 'Básico', days: 3, price: 'R$ 9,90', description: 'Divulgação inicial' },
  { name: 'Destaque', days: 7, price: 'R$ 19,90', description: 'Mais tempo em evidência' },
  { name: 'Premium', days: 15, price: 'R$ 39,90', description: 'Divulgação prolongada' },
  { name: 'Exclusivo', days: 30, price: 'R$ 69,90', description: 'Campanha de 30 dias' }
];

const subscriptionPlans = [
  {
    id: 'loja-essencial', name: 'Loja Essencial',
    audience: 'Pequenos negócios', price: 'R$ 39,90',
    period: 'por mês',
    features: ['Perfil comercial', 'Vitrine de produtos', 'Presença no Marketplace']
  },
  {
    id: 'loja-pro', name: 'Loja Pro',
    audience: 'Lojas em crescimento', price: 'R$ 79,90',
    period: 'por mês',
    features: ['Benefícios Essencial', 'Mais recursos de divulgação', 'Vitrine ampliada']
  },
  {
    id: 'empresa', name: 'Empresa',
    audience: 'Empresas e operações maiores',
    price: 'R$ 149,90', period: 'por mês',
    features: ['Benefícios Pro', 'Recursos empresariais', 'Mais possibilidades de gestão']
  }
];

const moduleContent = {
  services: {
    title: 'Serviços',
    sections: ['Construção e reformas', 'Beleza e estética', 'Tecnologia', 'Limpeza e manutenção', 'Aulas e consultorias', 'Transporte e mudanças'],
    action: 'Encontrar profissionais'
  },
  delivery: {
    title: 'Alimentação e Delivery',
    sections: ['Restaurantes', 'Lanchonetes', 'Pizzarias', 'Mercados', 'Padarias'],
    action: 'Explorar estabelecimentos'
  },
  realestate: {
    title: 'Imóveis',
    sections: ['Comprar', 'Alugar', 'Temporada', ...propertyTypes],
    action: 'Encontrar imóveis'
  },
  vehicles: {
    title: 'Veículos',
    sections: ['Carros', 'Motos', 'Caminhões', 'Utilitários', 'Novos', 'Usados'],
    action: 'Encontrar veículos'
  },
  travel: {
    title: 'Viagens e Turismo',
    sections: ['Destinos nacionais', 'Destinos internacionais', 'Hotéis', 'Pacotes turísticos', 'Passeios'],
    action: 'Explorar destinos'
  },
  community: {
    title: 'Comunidade',
    sections: ['Feed de publicações', 'Grupos por cidade', 'Grupos de interesses', 'Conversas', 'Minhas publicações'],
    action: 'Explorar comunidade'
  },
  wallet: {
    title: 'Carteira MUVORA',
    sections: ['Métodos de pagamento', 'Histórico', 'Comprovantes', 'Recebimentos', 'Reembolsos'],
    action: 'Ver carteira'
  }
};

const moduleCategoryIcons = {
  services: {
    'Construção e reformas': '🏗️', 'Beleza e estética': '💅',
    Tecnologia: '💻', 'Limpeza e manutenção': '🧹',
    'Aulas e consultorias': '🎓', 'Transporte e mudanças': '🚚'
  },
  delivery: {
    Restaurantes: '🍽️', Lanchonetes: '🍔',
    Pizzarias: '🍕', Mercados: '🛒', Padarias: '🥖'
  },
  realestate: {
    Comprar: '🔑', Alugar: '📋', Temporada: '🏖️',
    Casas: '🏡', Apartamentos: '🏢', Terrenos: '🌳',
    'Sítios e chácaras': '🌾', 'Imóveis comerciais': '🏬',
    Kitnets: '🏠', Fazendas: '🚜'
  },
  vehicles: {
    Carros: '🚗', Motos: '🏍️', Caminhões: '🚛',
    Utilitários: '🚐', Novos: '✨', Usados: '🔄'
  },
  travel: {
    'Destinos nacionais': '🇧🇷',
    'Destinos internacionais': '🌍',
    Hotéis: '🏨', 'Pacotes turísticos': '🧳', Passeios: '🗺️'
  },
  community: {
    'Feed de publicações': '📰', 'Grupos por cidade': '📍',
    'Grupos de interesses': '👥', Conversas: '💬',
    'Minhas publicações': '✍️'
  },
  wallet: {
    'Métodos de pagamento': '💳', Histórico: '📜',
    Comprovantes: '🧾', Recebimentos: '💰', Reembolsos: '↩️'
  }
};

export default function App() {
// AUTENTICAÇÃO GLOBAL MUVORA
const [authUser, setAuthUser] = useState(null);
const [authLoading, setAuthLoading] = useState(true);
const [authMode, setAuthMode] = useState('login');
const [authEmail, setAuthEmail] = useState('');
const [authPassword, setAuthPassword] = useState('');
const [authName, setAuthName] = useState('');
const [profileData, setProfileData] = useState({ full_name: '', phone: '', avatar_url: '' });
const [profileLoading, setProfileLoading] = useState(false);
const [profileSaving, setProfileSaving] = useState(false);
const [profilePhotoUploading, setProfilePhotoUploading] = useState(false);
const [authNewPassword, setAuthNewPassword] = useState('');
const [authConfirmPassword, setAuthConfirmPassword] = useState('');
// VERIFICAR SESSÃO E MONITORAR LOGIN
useEffect(() => {
  let mounted = true;

  async function checkSession() {
    try {
      const { data, error } = await supabase.auth.getSession();

      if (error) throw error;

      if (mounted) {
        setAuthUser(data.session?.user ?? null);
      }
    } catch (error) {
      console.log('Erro ao verificar sessão:', error.message);
    } finally {
      if (mounted) setAuthLoading(false);
    }
  }

  checkSession();

  const {
    data: { subscription }
  } = supabase.auth.onAuthStateChange((event, session) => {
    if (mounted) {
      setAuthUser(session?.user ?? null);
      setAuthLoading(false);
    }
  });

  return () => {
    mounted = false;
    subscription.unsubscribe();
  };
}, []);

// CARREGAR E GARANTIR O PERFIL DO USUÁRIO
useEffect(() => {
  if (!authUser?.id) {
    setProfileData({ full_name: '', phone: '', avatar_url: '' });
    return;
  }
  let active = true;
  async function loadProfile() {
    setProfileLoading(true);
    try {
      const { data, error } = await supabase
        .from('profiles').select('id, full_name, phone, avatar_url, account_type')
        .eq('id', authUser.id).maybeSingle();
      if (error) throw error;
      let profile = data;
      if (!profile) {
        const initialProfile = {
          id: authUser.id,
          full_name: authUser.user_metadata?.full_name || authUser.email?.split('@')[0] || '',
          phone: '', avatar_url: ''
        };
        const { data: created, error: createError } = await supabase
          .from('profiles').upsert(initialProfile, { onConflict: 'id' })
          .select('id, full_name, phone, avatar_url, account_type').single();
        if (createError) throw createError;
        profile = created;
      }
      if (active) setProfileData({
        full_name: profile.full_name || '',
        phone: profile.phone || '',
        avatar_url: profile.avatar_url || ''
      });
    } catch (error) {
      console.log('Erro ao carregar perfil:', error.message);
      if (active) setProfileData({
        full_name: authUser.user_metadata?.full_name || '', phone: '', avatar_url: ''
      });
    } finally {
      if (active) setProfileLoading(false);
    }
  }
  loadProfile();
  return () => { active = false; };
}, [authUser?.id]);
// ENTRAR NA MUVORA
async function handleLogin() {
  if (!authEmail.trim() || !authPassword) {
    Alert.alert('Atenção', 'Informe seu e-mail e sua senha.');
    return;
  }

  try {
    setAuthLoading(true);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: authEmail.trim().toLowerCase(),
      password: authPassword
    });

    if (error) throw error;

    setAuthUser(data.user);
    setPage('home');
    setActiveTab('Início');

    Alert.alert('Bem-vindo!', 'Você entrou na MUVORA.');
  } catch (error) {
    Alert.alert('Não foi possível entrar', error.message);
  } finally {
    setAuthLoading(false);
  }
}

// CRIAR CONTA
async function handleRegister() {
  if (!authName.trim() || !authEmail.trim() || !authPassword) {
    Alert.alert('Atenção', 'Preencha nome, e-mail e senha.');
    return;
  }

  if (authPassword.length < 6) {
    Alert.alert('Senha inválida', 'Use pelo menos 6 caracteres.');
    return;
  }

  try {
    setAuthLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email: authEmail.trim().toLowerCase(),
      password: authPassword,
      options: {
        data: {
          full_name: authName.trim()
        }
      }
    });

    if (error) throw error;

    if (data.session) {
      setAuthUser(data.user);
      setPage('home');
      setActiveTab('Início');
    } else {
      Alert.alert(
        'Cadastro realizado',
        'Confira seu e-mail para confirmar a conta e depois entre na MUVORA.'
      );
      setAuthMode('login');
    }
  } catch (error) {
    Alert.alert('Erro no cadastro', error.message);
  } finally {
    setAuthLoading(false);
  }
}

// RECUPERAR SENHA
async function handlePasswordRecovery() {
  if (!authEmail.trim()) {
    Alert.alert('Atenção', 'Informe seu e-mail primeiro.');
    return;
  }

  try {
    setAuthLoading(true);

    const { error } = await supabase.auth.resetPasswordForEmail(
      authEmail.trim().toLowerCase(),
      {
        redirectTo: 'https://stalwart-zabaione-d4b57e.netlify.app'
      }
    );

    if (error) throw error;

    Alert.alert(
      'E-mail enviado',
      'Se o endereço estiver cadastrado, você receberá as instruções para redefinir sua senha.'
    );
  } catch (error) {
    Alert.alert('Erro', error.message);
  } finally {
    setAuthLoading(false);
  }
}

// SAIR DA CONTA
async function handleLogout() {
  try {
    const { error } = await supabase.auth.signOut();

    if (error) throw error;

    setAuthUser(null);
    setPage('home');
    setActiveTab('Início');
    setAuthPassword('');

  } catch (error) {
    Alert.alert('Erro ao sair', error.message);
  }
}

  const [statusBanco, setStatusBanco] = useState('Verificando conexão...');
  const [page, setPage] = useState('home');
  const [activeTab, setActiveTab] = useState('Início');
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedModuleCategory, setSelectedModuleCategory] = useState('');

  const [search, setSearch] = useState('');
  const [sellerType, setSellerType] = useState('Pessoa física');
  const [favorites, setFavorites] = useState([]);

  const [products, setProducts] = useState(initialProducts);
  const [editingListing, setEditingListing] = useState(null);
  const [savingListing, setSavingListing] = useState(false);
  const [premiumListingIds, setPremiumListingIds] = useState([]);

  // Somente campanhas com pagamento confirmado e período ativo entram nos destaques.
  useEffect(() => {
    let active = true;
    async function loadPaidPromotions() {
      try {
        const now = new Date().toISOString();
        const { data, error } = await supabase
          .from('marketplace_promotions')
          .select('listing_id')
          .or('payment_status.eq.paid,is_demo.eq.true')
          .eq('status', 'active')
          .not('starts_at', 'is', null)
          .not('ends_at', 'is', null)
          .lte('starts_at', now)
          .gt('ends_at', now);
        if (error) throw error;
        if (active) setPremiumListingIds((data || []).map(item => String(item.listing_id)));
      } catch (error) {
        console.log('Não foi possível carregar anúncios Premium:', error.message);
        if (active) setPremiumListingIds([]);
      }
    }
    loadPaidPromotions();
    return () => { active = false; };
  }, []);

  // CARREGAR ANÚNCIOS PUBLICADOS NO SUPABASE
  useEffect(() => {
    if (!authUser?.id) return;

    let active = true;

    async function loadMarketplaceListings() {
      try {
        const { data, error } = await supabase
          .from('marketplace_listings')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) throw error;

        const savedProducts = (data || []).map(row => {
          const details = row.property_details || {};
          const images = Array.isArray(row.images)
            ? row.images.map(image =>
                typeof image === 'string'
                  ? { uri: image, name: 'Foto do anúncio' }
                  : image
              )
            : [];

          return {
            id: row.id,
            title: row.title || '',
            category: row.category || '',
            subcategory: row.subcategory || '',
            price: Number(row.price) || 0,
            seller: row.seller_type === 'Loja' ? 'Loja' : 'Vendedor',
            type: row.seller_type || 'Pessoa física',
            icon: '📦',
            description: row.description || '',
            images,
            condition: row.condition || '',
            location: row.address || [row.city, row.state].filter(Boolean).join(' - '),
            propertyPurpose: details.propertyPurpose || '',
            bedrooms: details.bedrooms ?? '',
            bathrooms: details.bathrooms ?? '',
            parkingSpaces: details.parkingSpaces ?? '',
            area: details.area ?? '',
            landArea: details.landArea ?? '',
            condominium: details.condominium || '',
            iptu: details.iptu || '',
            address: {
              street: row.street || '',
              number: row.number || '',
              zip: row.postal_code || '',
              neighborhood: row.neighborhood || '',
              city: row.city || '',
              state: row.state || ''
            },
            addressStreet: row.street || '',
            addressNumber: row.number || '',
            addressZip: row.postal_code || '',
            addressNeighborhood: row.neighborhood || '',
            addressCity: row.city || '',
            addressState: row.state || '',
            sellerWhatsApp: row.whatsapp || '',
            coordinates: row.latitude != null && row.longitude != null
              ? { latitude: row.latitude, longitude: row.longitude }
              : null,
            userId: row.user_id,
            createdAt: row.created_at
          };
        });

        if (active) {
          setProducts(old => [
            ...savedProducts,
            ...old.filter(product =>
              !savedProducts.some(saved => saved.id === product.id)
            )
          ]);
        }
      } catch (error) {
        console.error('Erro ao carregar anúncios:', error);
      }
    }

    loadMarketplaceListings();

    return () => {
      active = false;
    };
  }, [authUser?.id]);


  const [selectedCategory, setSelectedCategory] = useState('Eletrônicos');
  const [selectedSubcategory, setSelectedSubcategory] = useState('Celulares');
  const [selectedFilter, setSelectedFilter] = useState('Todas');
  const [productImages, setProductImages] = useState([]);
  const [productCondition, setProductCondition] = useState('Novo');
  const [productLocation, setProductLocation] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newPrice, setNewPrice] = useState('');

  // Campos específicos de imóveis.
  const [propertyPurpose, setPropertyPurpose] = useState('Venda');
  const [propertyBedrooms, setPropertyBedrooms] = useState('');
  const [propertyBathrooms, setPropertyBathrooms] = useState('');
  const [propertyParking, setPropertyParking] = useState('');
  const [propertyArea, setPropertyArea] = useState('');
  const [propertyAreaLand, setPropertyAreaLand] = useState('');
  const [propertyCondominium, setPropertyCondominium] = useState('');
  const [propertyIptu, setPropertyIptu] = useState('');

  const [sellerWhatsApp, setSellerWhatsApp] = useState('');

  const [addressStreet, setAddressStreet] = useState('');
  const [addressNumber, setAddressNumber] = useState('');
  const [addressZip, setAddressZip] = useState('');
  const [addressNeighborhood, setAddressNeighborhood] = useState('');
  const [addressCity, setAddressCity] = useState('');
  const [addressState, setAddressState] = useState('');

  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [productCoordinates, setProductCoordinates] = useState(null);

  const [ads, setAds] = useState(initialAds);
  const [currentAd, setCurrentAd] = useState(0);
  const [adTitle, setAdTitle] = useState('');
  const [adDescription, setAdDescription] = useState('');
  const [adAdvertiser, setAdAdvertiser] = useState('');
  const [adFormat, setAdFormat] = useState('Imagem');
  const [adPlan, setAdPlan] = useState('Destaque');
  const [selectedMedia, setSelectedMedia] = useState(null);
  const [isPickingMedia, setIsPickingMedia] = useState(false);

  const [selectedBillingItem, setSelectedBillingItem] = useState(null);
  const [promotionListing, setPromotionListing] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('Pix');
  const [purchases, setPurchases] = useState([]);
  const [paymentStatus, setPaymentStatus] = useState(
    'Demonstração — integração pendente'
  );

  // Módulo de viagens conectado às tabelas travel_destinations,
  // travel_offers e travel_bookings do Supabase.
  const [travelDestinations, setTravelDestinations] = useState([]);
  const [travelOffers, setTravelOffers] = useState([]);
  const [myTravelOffers, setMyTravelOffers] = useState([]);
  const [myTravelBookings, setMyTravelBookings] = useState([]);
  const [travelOwnerBookings, setTravelOwnerBookings] = useState([]);
  const [selectedTravelOffer, setSelectedTravelOffer] = useState(null);
  const [travelDestinationId, setTravelDestinationId] = useState('');
  const [travelTitle, setTravelTitle] = useState('');
  const [travelDescription, setTravelDescription] = useState('');
  const [travelPrice, setTravelPrice] = useState('');
  const [travelDepartureDate, setTravelDepartureDate] = useState('');
  const [travelReturnDate, setTravelReturnDate] = useState('');
  const [travelSlots, setTravelSlots] = useState('1');
  const [travelQuantity, setTravelQuantity] = useState('1');
  const [travelLoading, setTravelLoading] = useState(false);
  const [travelSaving, setTravelSaving] = useState(false);
  const [travelAuthUser, setTravelAuthUser] = useState(null);
  const [travelAuthEmail, setTravelAuthEmail] = useState('');
  const [travelAuthPassword, setTravelAuthPassword] = useState('');
  const [travelRecoveryMode, setTravelRecoveryMode] = useState(false);
  const [travelNewPassword, setTravelNewPassword] = useState('');
  const [travelConfirmPassword, setTravelConfirmPassword] = useState('');

  const lastLogoTap = useRef(0);

  // CONEXÃO SUPABASE ORIGINAL — MANTIDA SEM ALTERAÇÕES.
  useEffect(() => {
    async function testConnection() {
      try {
        const { error } = await supabase
          .from('categories')
          .select('id')
          .limit(1);

        setStatusBanco(error ? 'Banco indisponível' : 'Banco conectado!');
      } catch {
        setStatusBanco('Falha na conexão');
      }
    }
    testConnection();
  }, []);

  // Detecta o retorno do link de recuperação enviado pelo Supabase.
  // O Expo Go entrega o endereço ao aplicativo por meio do Linking.
  useEffect(() => {
    let active = true;

    async function handleRecoveryUrl(url) {
      if (!url) return;
      try {
        const queryPart = url.includes('?') ? url.split('?')[1].split('#')[0] : '';
        const hashPart = url.includes('#') ? url.split('#')[1] : '';
        const params = new URLSearchParams([queryPart, hashPart].filter(Boolean).join('&'));
        const accessToken = params.get('access_token');
        const refreshToken = params.get('refresh_token');
        const code = params.get('code');
        const type = params.get('type');

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        } else if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken
          });
          if (error) throw error;
        }

        if (active && (type === 'recovery' || accessToken || code)) {
          setTravelRecoveryMode(true);
          setPage('group');
          setSelectedGroup(groups.find(item => item.id === 'travel'));
          setSelectedModuleCategory('');
          setActiveTab('Buscar');
          Alert.alert('Recuperação de senha', 'Agora crie uma nova senha para sua conta MUVORA.');
        }
      } catch (error) {
        if (active) Alert.alert('Link de recuperação', error?.message || 'Não foi possível validar o link. Solicite um novo e-mail.');
      }
    }

    Linking.getInitialURL().then(handleRecoveryUrl).catch(() => {});
    const linkSubscription = Linking.addEventListener('url', event => handleRecoveryUrl(event.url));
    const authSubscription = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY' && active) {
        setTravelRecoveryMode(true);
        setPage('group');
        setSelectedGroup(groups.find(item => item.id === 'travel'));
        setSelectedModuleCategory('');
        setActiveTab('Buscar');
      }
    });

    return () => {
      active = false;
      linkSubscription?.remove?.();
      authSubscription?.data?.subscription?.unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (ads.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentAd(old => (old + 1) % ads.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [ads.length]);

  async function getRealLocation() {
    try {
      setIsGettingLocation(true);
      const permission = await Location.requestForegroundPermissionsAsync();

      if (permission.status !== 'granted') {
        Alert.alert(
          'Permissão necessária',
          'Permita o acesso à localização do aparelho para preencher o endereço automaticamente. Você também pode digitar todos os campos manualmente.'
        );
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
        // No Android, permite solicitar o modo de localização aprimorada (GPS + Wi-Fi + rede).
        mayShowUserSettingsDialog: true
      });

      const coords = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude
      };

      setProductCoordinates(coords);

      let place = null;
      let formattedAddressFromProvider = '';

      if (Platform.OS === 'web') {
        // expo-location não oferece reverse geocoding no navegador (Web).
        // No site publicado, consultar Photon/OSM para converter as coordenadas em endereço.
        const reverseUrl = new URL('https://photon.komoot.io/reverse');
        reverseUrl.searchParams.set('lat', String(coords.latitude));
        reverseUrl.searchParams.set('lon', String(coords.longitude));
        reverseUrl.searchParams.set('lang', 'pt');

        const response = await fetch(reverseUrl.toString());
        if (!response.ok) {
          throw new Error(`O serviço de endereços respondeu com erro (${response.status}).`);
        }

        const result = await response.json();
        const properties = result?.features?.[0]?.properties;
        if (properties) {
          place = {
            street: properties.street || properties.name || '',
            streetNumber: properties.housenumber || '',
            postalCode: properties.postcode || '',
            district: properties.district || properties.suburb || properties.locality || '',
            city: properties.city || properties.town || properties.village || properties.county || '',
            region: properties.state || ''
          };
          formattedAddressFromProvider = [
            properties.name,
            properties.housenumber,
            properties.street,
            properties.district || properties.suburb,
            properties.city || properties.town || properties.village,
            properties.state,
            properties.postcode,
            properties.country
          ].filter(Boolean).join(', ');
        }
      } else {
        const places = await Location.reverseGeocodeAsync(coords);
        place = places?.[0] || null;
      }

      if (!place) {
        Alert.alert(
          'Endereço não encontrado',
          'O aparelho encontrou as coordenadas, mas o serviço de endereços não retornou um endereço. Preencha os campos manualmente.'
        );
        return;
      }

      // O Android também pode devolver o endereço completo em formattedAddress,
      // mesmo quando rua, número ou CEP vêm separados como null.
      const formattedAddress = String(place.formattedAddress || formattedAddressFromProvider || '').trim();
      const formattedParts = formattedAddress
        .split(',')
        .map(part => part.trim())
        .filter(Boolean);
      const formattedNumber = formattedParts
        .slice(1)
        .map(part => part.match(/^(\d+[A-Za-z]?)\b/)?.[1] || '')
        .find(Boolean) || '';
      const formattedZip = formattedAddress.match(/\b\d{5}-?\d{3}\b/)?.[0] || '';

      // Não inventar dados: usar o endereço formatado apenas como fallback
      // quando o provedor não preencher os campos estruturados.
      const gpsStreet = String(place.street || place.name || formattedParts[0] || '').trim();
      const gpsNumber = String(place.streetNumber || formattedNumber || '').trim();
      const gpsZip = String(place.postalCode || formattedZip || '').trim();
      const gpsNeighborhood = String(place.district || '').trim();
      const gpsCity = String(place.city || place.subregion || '').trim();
      const gpsState = String(place.region || '').trim();

      setAddressStreet(old => old.trim() ? old : gpsStreet);
      setAddressNumber(old => old.trim() ? old : gpsNumber);
      setAddressZip(old => old.trim() ? old : gpsZip);
      setAddressNeighborhood(old => old.trim() ? old : gpsNeighborhood);
      setAddressCity(old => old.trim() ? old : gpsCity);
      setAddressState(old => old.trim() ? old : gpsState);

      const foundAddress = formattedAddress || [
        gpsStreet, gpsNumber, gpsNeighborhood, gpsCity, gpsState, gpsZip
      ].filter(Boolean).join(', ');
      const missingFields = [
        !gpsStreet && 'rua',
        !gpsNumber && 'número',
        !gpsZip && 'CEP',
        !gpsNeighborhood && 'bairro',
        !gpsCity && 'cidade',
        !gpsState && 'estado'
      ].filter(Boolean);

      Alert.alert(
        missingFields.length ? 'Localização parcial' : 'Localização encontrada',
        `${foundAddress || 'As coordenadas foram obtidas.'}` +
          (missingFields.length
            ? `\n\nO serviço de mapas não retornou: ${missingFields.join(', ')}. Complete esses campos manualmente.`
            : '\n\nConfira os dados antes de publicar.')
      );
    } catch (error) {
      Alert.alert(
        'Erro de localização',
        error?.message || 'Não foi possível obter sua localização.'
      );
    } finally {
      setIsGettingLocation(false);
    }
  }

  async function openSellerWhatsApp(product) {
    const phone = normalizeWhatsApp(
      product?.sellerWhatsApp || product?.whatsapp || ''
    );

    if (!phone) {
      Alert.alert(
        'Contato indisponível',
        'Este vendedor ainda não cadastrou um número de WhatsApp neste anúncio.'
      );
      return;
    }

    const itemType = product.category === 'Imóveis' ? 'imóvel' : 'produto';
    const message =
      `Olá! Tenho interesse no ${itemType} "${product.title}" anunciado na MUVORA. ` +
      `Gostaria de mais informações sobre o valor ${product.price}.`;

    const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(
        'Não foi possível abrir o WhatsApp',
        'Verifique se o WhatsApp está instalado no aparelho ou tente novamente.'
      );
    }
  }

  async function pickProductImages() {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert('Permissão necessária', 'Permita o acesso à galeria.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 8,
        quality: 0.85,
        base64: true
      });

      if (result.canceled || !result.assets) return;

      const newImages = result.assets.map(asset => ({
        uri: asset.uri,
        // Manter os bytes retornados pelo ImagePicker: publishDemo usa base64
        // para enviar a imagem ao Supabase Storage no React Native.
        base64: asset.base64 || null,
        mimeType: asset.mimeType || 'image/jpeg',
        name: asset.fileName || 'Foto do anúncio'
      }));

      setProductImages(old => [...old, ...newImages].slice(0, 8));
    } catch (error) {
      Alert.alert('Erro', error?.message || 'Não foi possível abrir a galeria.');
    }
  }

  function removeProductImage(index) {
    setProductImages(old => old.filter((_, i) => i !== index));
  }

  function startEditListing(product) {
    if (!product?.id || !authUser?.id || String(product.userId) !== String(authUser.id)) {
      Alert.alert('Acesso não permitido', 'Você só pode alterar anúncios publicados pela sua conta.');
      return;
    }
    setEditingListing(product);
    setSellerType(product.type || 'Pessoa física');
    setSelectedCategory(product.category || 'Outros produtos');
    setSelectedSubcategory(product.subcategory || '');
    setNewTitle(product.title || '');
    setNewDescription(product.description || '');
    const cents = typeof product.price === 'number'
      ? Math.round(product.price * 100)
      : String(product.price || '').replace(/\D/g, '');
    setNewPrice(formatCurrencyInput(cents));
    setProductImages((product.images || []).map(image => ({
      uri: typeof image === 'string' ? image : image.uri,
      name: typeof image === 'string' ? 'Foto do anúncio' : (image.name || 'Foto do anúncio'),
      base64: null
    })).filter(image => image.uri));
    setProductCondition(product.condition || 'Novo');
    setSellerWhatsApp(product.sellerWhatsApp || '');
    setAddressStreet(product.addressStreet || product.address?.street || '');
    setAddressNumber(product.addressNumber || product.address?.number || '');
    setAddressZip(product.addressZip || product.address?.zip || '');
    setAddressNeighborhood(product.addressNeighborhood || product.address?.neighborhood || '');
    setAddressCity(product.addressCity || product.address?.city || '');
    setAddressState(product.addressState || product.address?.state || '');
    setProductCoordinates(product.coordinates || null);
    setPropertyPurpose(product.propertyPurpose || 'Venda');
    setPropertyBedrooms(String(product.bedrooms ?? ''));
    setPropertyBathrooms(String(product.bathrooms ?? ''));
    setPropertyParking(String(product.parkingSpaces ?? ''));
    setPropertyArea(String(product.area ?? ''));
    setPropertyAreaLand(String(product.landArea ?? ''));
    setPropertyCondominium(product.condominium || '');
    setPropertyIptu(product.iptu || '');
    setPage('publish');
  }

  function cancelEditListing() {
    setEditingListing(null);
    setProductImages([]);
    setNewTitle('');
    setNewDescription('');
    setNewPrice('');
    setPage('myAds');
  }

  async function deleteMarketplaceListing(product) {
    console.log('[MUVORA] Clique em excluir anúncio:', product?.id);

    if (!product?.id || !authUser?.id || String(product.userId) !== String(authUser.id)) {
      const message = 'Não foi possível identificar este anúncio como seu. Atualize a página e tente novamente.';
      if (Platform.OS === 'web') globalThis.alert?.(message);
      else Alert.alert('Acesso não permitido', message);
      return;
    }

    // A exclusão é executada diretamente. Evita depender de confirm()/Alert,
    // que podem não abrir em alguns navegadores móveis.
    try {
      const { data, error } = await supabase
        .from('marketplace_listings')
        .delete()
        .eq('id', product.id)
        .eq('user_id', authUser.id)
        .select('id');

      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error('O banco não confirmou a exclusão. Verifique sua conexão e tente novamente.');
      }

      setProducts(old => old.filter(item => String(item.id) !== String(product.id)));
      setPremiumListingIds(old => old.filter(id => String(id) !== String(product.id)));
      if (Platform.OS === 'web') globalThis.alert?.('Anúncio excluído com sucesso.');
      else Alert.alert('Anúncio excluído', 'O anúncio foi removido do Marketplace.');
    } catch (error) {
      console.error('[MUVORA] Erro ao excluir anúncio:', error);
      const message = error?.message || 'Ocorreu um erro inesperado.';
      if (Platform.OS === 'web') globalThis.alert?.('Não foi possível excluir o anúncio: ' + message);
      else Alert.alert('Não foi possível excluir', message);
    }
  }

  function changeMarketplaceCategory(category) {
    setSelectedCategory(category);
    const found = marketplaceCategories.find(item => item.name === category);
    setSelectedSubcategory(found?.subcategories?.[0] || '');

    if (category === 'Imóveis') {
      setPropertyPurpose('Venda');
      setProductCondition('Não se aplica');
    }
  }

  async function pickAdMedia() {
    try {
      setIsPickingMedia(true);
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Permissão necessária',
          'Permita o acesso à galeria para escolher sua imagem ou vídeo.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: adFormat === 'Vídeo' ? ['videos'] : ['images'],
        allowsEditing: false,
        quality: 0.85
      });

      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];
      setSelectedMedia({
        uri: asset.uri,
        type: asset.type || (adFormat === 'Vídeo' ? 'video' : 'image'),
        fileName: asset.fileName || 'Arquivo selecionado',
        mimeType: asset.mimeType || null,
        fileSize: asset.fileSize || null
      });
    } catch (error) {
      Alert.alert(
        'Erro ao selecionar mídia',
        error?.message || 'Não foi possível abrir a galeria.'
      );
    } finally {
      setIsPickingMedia(false);
    }
  }

  function changeAdFormat(format) {
    setAdFormat(format);
    setSelectedMedia(null);
  }

  function goHome() {
    setPage('home');
    setSelectedGroup(null);
    setSelectedProduct(null);
    setSelectedModuleCategory('');
    setActiveTab('Início');
  }

  
async function handleLogoPress() {
  const now = Date.now();

  if (now - lastLogoTap.current < 500) {
    lastLogoTap.current = 0;

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError) throw userError;

      if (!userData?.user) {
        Alert.alert(
          'Acesso restrito',
          'Entre na sua conta para continuar.'
        );
        return;
      }

      const { data: isAdmin, error: adminError } =
        await supabase.rpc('muvora_is_admin');

      if (adminError) throw adminError;

      if (isAdmin !== true) {
        Alert.alert(
          'Acesso restrito',
          'Sua conta não tem autorização para acessar o painel administrativo.'
        );
        return;
      }

      setPage('admin');
      setSelectedGroup(null);
      setSelectedProduct(null);
      setSelectedModuleCategory('');
      setActiveTab('Início');

    } catch (error) {
      Alert.alert(
        'Erro de autorização',
        error?.message ||
          'Não foi possível verificar sua permissão administrativa.'
      );
    }

    return;
  }

  lastLogoTap.current = now;
}


  function openGroup(group) {
    setSelectedGroup(group);
    setSelectedModuleCategory('');
    setPage('group');
    setActiveTab('Buscar');
    if (group.id === 'travel') loadTravelData();
  }

  function openModuleCategory(category) {
    setSelectedModuleCategory(category);
    setPage('groupCategory');
  }

  function backToGroup() {
    setSelectedModuleCategory('');
    setPage('group');
  }

  function toggleFavorite(id) {
    setFavorites(old =>
      old.includes(id) ? old.filter(x => x !== id) : [...old, id]
    );
  }

  function openProduct(product) {
    setSelectedProduct(product);
    setPage('product');
  }

  function resetPropertyFields() {
    setPropertyPurpose('Venda');
    setPropertyBedrooms('');
    setPropertyBathrooms('');
    setPropertyParking('');
    setPropertyArea('');
    setPropertyAreaLand('');
    setPropertyCondominium('');
    setPropertyIptu('');
  }

  function startPropertyPublish(type) {
    setSelectedCategory('Imóveis');
    setSelectedSubcategory(propertyTypes.includes(type) ? type : 'Casas');

    if (type === 'Comprar') setPropertyPurpose('Venda');
    else if (type === 'Alugar') setPropertyPurpose('Aluguel');
    else if (type === 'Temporada') setPropertyPurpose('Temporada');
    else if (!propertyTypes.includes(type)) setPropertyPurpose('Venda');

    setProductCondition('Não se aplica');
    setPage('publish');
  }

  async function publishDemo() {
    if (savingListing) return;
    if (!newTitle.trim() || !newPrice.trim()) {
      Alert.alert('Atenção', 'Preencha o título e o preço.');
      return;
    }

    if (productImages.length === 0) {
      Alert.alert(
        'Adicione fotos',
        'Selecione pelo menos uma foto para o anúncio.'
      );
      return;
    }

    if (!addressCity.trim() || !addressState.trim()) {
      Alert.alert(
        'Localização incompleta',
        'Informe pelo menos a cidade e o estado do anúncio.'
      );
      return;
    }

    const phoneDigits = sellerWhatsApp.replace(/\D/g, '');

    if (phoneDigits.length !== 10 && phoneDigits.length !== 11) {
      Alert.alert(
        'WhatsApp inválido',
        'Informe um número brasileiro com DDD. Exemplo: (69) 99999-9999.'
      );
      return;
    }

    if (
      selectedCategory === 'Imóveis' &&
      !propertyPurpose
    ) {
      Alert.alert('Atenção', 'Selecione se o imóvel é para venda, aluguel ou temporada.');
      return;
    }

    const categoryInfo = marketplaceCategories.find(
      item => item.name === selectedCategory
    );

    const publicLocation = buildPublicLocation(
      addressNeighborhood, addressCity, addressState
    );

    const isProperty = selectedCategory === 'Imóveis';

    const newProduct = {
      id: 'product-' + Date.now(),
      title: newTitle.trim(),
      category: selectedCategory,
      subcategory: selectedSubcategory,
      price: newPrice.trim(),
      seller: sellerType === 'Loja' ? 'Minha loja' : 'Vendedor',
      type: sellerType,
      icon: isProperty
        ? (subcategoryIcons[selectedSubcategory] || '🏠')
        : (subcategoryIcons[selectedSubcategory] || categoryInfo?.icon || '📦'),
      description: newDescription.trim() ||
        (isProperty ? 'Imóvel anunciado na MUVORA.' : 'Produto anunciado na MUVORA.'),
      images: productImages,
      condition: isProperty ? 'Não se aplica' : productCondition,
      location: publicLocation,

      // Informações específicas do imóvel.
      propertyPurpose: isProperty ? propertyPurpose : null,
      bedrooms: isProperty ? propertyBedrooms.trim() : '',
      bathrooms: isProperty ? propertyBathrooms.trim() : '',
      parkingSpaces: isProperty ? propertyParking.trim() : '',
      area: isProperty ? propertyArea.trim() : '',
      landArea: isProperty ? propertyAreaLand.trim() : '',
      condominium: isProperty ? propertyCondominium.trim() : '',
      iptu: isProperty ? propertyIptu.trim() : '',

      address: {
        street: addressStreet.trim(),
        number: addressNumber.trim(),
        zip: addressZip.trim(),
        neighborhood: addressNeighborhood.trim(),
        city: addressCity.trim(),
        state: addressState.trim()
      },

      addressStreet: addressStreet.trim(),
      addressNumber: addressNumber.trim(),
      addressZip: addressZip.trim(),
      addressNeighborhood: addressNeighborhood.trim(),
      addressCity: addressCity.trim(),
      addressState: addressState.trim(),
      sellerWhatsApp: normalizeWhatsApp(sellerWhatsApp),
      coordinates: productCoordinates
    };

    // Preserva URLs das fotos existentes e envia somente as novas.
    let publishStage = 'preparação do anúncio';
    setSavingListing(true);
    try {
      if (!authUser?.id) {
        Alert.alert('Sessão necessária', 'Entre na sua conta para publicar o anúncio.');
        return;
      }

      const uploadedImages = [];

      for (let i = 0; i < (newProduct.images || []).length; i++) {
        publishStage = `envio da foto ${i + 1}`;
        const photo = newProduct.images[i];
        if (photo.uri && /^https?:\/\//i.test(photo.uri) && !photo.base64) {
          uploadedImages.push({ uri: photo.uri, name: photo.name || 'Foto do anúncio' });
          continue;
        }
        if (!photo.base64) {
          throw new Error('Não foi possível preparar uma das fotos. Remova essa foto e selecione-a novamente.');
        }

        // Envia bytes decodificados, sem depender de Blob criado de uma URI local.
        const imageBytes = base64ToUint8Array(photo.base64);
        if (!imageBytes.length) {
          throw new Error('Uma das fotos selecionadas está vazia ou em formato inválido.');
        }

        const mimeType = String(photo.mimeType || 'image/jpeg').toLowerCase();
        const mimeExtension = {
          'image/jpeg': 'jpg',
          'image/jpg': 'jpg',
          'image/png': 'png',
          'image/webp': 'webp',
          'image/heic': 'heic',
          'image/heif': 'heic'
        };
        const extension = mimeExtension[mimeType] || 'jpg';
        const filePath = `${authUser.id}/${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from('muvora-listing-images')
          .upload(filePath, imageBytes.buffer, {
            contentType: mimeExtension[mimeType] ? mimeType : 'image/jpeg',
            upsert: false
          });

        if (uploadError) throw uploadError;

        const { data: publicData } = supabase.storage
          .from('muvora-listing-images')
          .getPublicUrl(filePath);

        uploadedImages.push({
          uri: publicData.publicUrl,
          name: photo.name || 'Foto do anúncio'
        });
      }

      newProduct.images = uploadedImages;

      const priceValue = typeof newProduct.price === 'number'
        ? newProduct.price
        : Number(String(newProduct.price || '').replace(/\D/g, '')) / 100;

      publishStage = editingListing ? 'atualização do anúncio no banco de dados' : 'gravação do anúncio no banco de dados';
      const listingPayload = {
        seller_type: newProduct.type || 'Pessoa física',
        title: newProduct.title, description: newProduct.description || '',
        category: newProduct.category || '', subcategory: newProduct.subcategory || '',
        price: priceValue, images: uploadedImages, condition: newProduct.condition || '',
        whatsapp: newProduct.sellerWhatsApp || '', address: newProduct.location || '',
        street: newProduct.addressStreet || '', number: newProduct.addressNumber || '',
        postal_code: newProduct.addressZip || '', neighborhood: newProduct.addressNeighborhood || '',
        city: newProduct.addressCity || '', state: newProduct.addressState || '',
        latitude: newProduct.coordinates?.latitude ?? newProduct.coordinates?.lat ?? null,
        longitude: newProduct.coordinates?.longitude ?? newProduct.coordinates?.lng ?? null,
        property_details: {
          propertyPurpose: newProduct.propertyPurpose || '', bedrooms: newProduct.bedrooms ?? null,
          bathrooms: newProduct.bathrooms ?? null, parkingSpaces: newProduct.parkingSpaces ?? null,
          area: newProduct.area ?? null, landArea: newProduct.landArea ?? null,
          condominium: newProduct.condominium || '', iptu: newProduct.iptu || ''
        }
      };
      let savedListing;
      if (editingListing?.id) {
        const { data, error } = await supabase.from('marketplace_listings')
          .update(listingPayload).eq('id', editingListing.id).eq('user_id', authUser.id)
          .select().single();
        if (error) throw error;
        savedListing = data;
      } else {
        const { data, error } = await supabase.from('marketplace_listings')
          .insert({ ...listingPayload, user_id: authUser.id }).select().single();
        if (error) throw error;
        savedListing = data;
      }
      newProduct.id = savedListing.id;
      newProduct.userId = authUser.id;
    } catch (error) {
      console.error('Erro ao publicar anúncio:', error);
      Alert.alert(
        editingListing ? 'Não foi possível salvar as alterações' : 'Não foi possível publicar',
        `Falha na etapa: ${publishStage}.\n\n${error?.message || 'Verifique sua conexão e tente novamente.'}`
      );
      return;
    } finally {
      setSavingListing(false);
    }

    const wasEditing = Boolean(editingListing);
    setEditingListing(null);
    setProducts(old => wasEditing
      ? old.map(item => String(item.id) === String(newProduct.id) ? newProduct : item)
      : [newProduct, ...old]);

    setNewTitle('');
    setNewDescription('');
    setNewPrice('');
    setProductImages([]);
    setProductCondition('Novo');
    setProductLocation('');
    setSellerWhatsApp('');

    setAddressStreet('');
    setAddressNumber('');
    setAddressZip('');
    setAddressNeighborhood('');
    setAddressCity('');
    setAddressState('');

    setProductCoordinates(null);

    if (isProperty) {
      resetPropertyFields();
      setSelectedCategory('Imóveis');
      setSelectedSubcategory('Casas');
    } else {
      setSelectedCategory('Eletrônicos');
      setSelectedSubcategory('Celulares');
    }

    Alert.alert(
      wasEditing ? 'Anúncio atualizado!' : 'Anúncio criado!',
      wasEditing ? 'Suas alterações foram salvas no Marketplace.' : 'Seu anúncio foi salvo no Marketplace. O endereço completo fica nos dados internos, mas somente bairro, cidade e estado são exibidos publicamente.',
      [
        { text: 'Ver anúncio', onPress: () => openProduct(newProduct) },
        {
          text: 'Ver Marketplace',
          onPress: () => {
            setSelectedGroup(groups[0]);
            setPage('group');
          }
        }
      ]
    );
  }

  function startPromoteListing(product) {
    if (!product?.id || !authUser?.id || String(product.userId) !== String(authUser.id)) {
      if (Platform.OS === 'web') globalThis.alert?.('Não foi possível identificar seu anúncio. Atualize a página.');
      else Alert.alert('Anúncio não encontrado', 'Atualize a página e tente novamente.');
      return;
    }
    setPromotionListing(product);
    setPage('promoteListing');
  }

  async function openListingPromotionCheckout(product, plan) {
    if (!product?.id || !authUser?.id || String(product.userId) !== String(authUser.id)) {
      if (Platform.OS === 'web') globalThis.alert?.('Não foi possível identificar seu anúncio. Atualize a página.');
      else Alert.alert('Anúncio não encontrado', 'Atualize a página e tente novamente.');
      return;
    }
    const amount = Number(String(plan.price).replace('R$', '').replace(/\\./g, '').replace(',', '.').trim());
    const startsAt = new Date();
    const endsAt = new Date(startsAt.getTime() + plan.days * 24 * 60 * 60 * 1000);
    try {
      const { error } = await supabase.from('marketplace_promotions').insert({
        listing_id: product.id,
        owner_id: authUser.id,
        plan_name: plan.name,
        amount,
        payment_status: 'pending',
        status: 'active',
        is_demo: true,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString()
      });
      if (error) throw error;
      setPremiumListingIds(old => Array.from(new Set([...old, String(product.id)])));
      setPromotionListing(null);
      setPage('myAds');
      if (Platform.OS === 'web') {
        globalThis.alert?.('Impulsionamento de teste ativado! Seu anúncio já está em destaque no Marketplace por ' + plan.days + ' dias. Nenhuma cobrança foi realizada.');
      } else {
        Alert.alert('Destaque ativado!', 'Seu anúncio já está em destaque no Marketplace por ' + plan.days + ' dias. Nenhuma cobrança foi realizada.');
      }
    } catch (error) {
      console.error('Erro ao ativar impulsionamento de teste:', error);
      const message = error?.message || 'Tente novamente.';
      if (Platform.OS === 'web') globalThis.alert?.('Não foi possível ativar o destaque: ' + message);
      else Alert.alert('Erro ao impulsionar', message);
    }
  }

  async function registerDemoOrder() {
    if (!selectedBillingItem) {
      Alert.alert('Pedido não encontrado', 'Selecione um plano novamente.');
      return;
    }

    const order = {
      id: 'MUV-' + Date.now(),
      item: selectedBillingItem.name,
      type: selectedBillingItem.type,
      description: selectedBillingItem.description,
      price: selectedBillingItem.price,
      method: paymentMethod,
      status: 'Não pago — aguardando integração',
      date: new Date().toLocaleString('pt-BR'),
      advertiser: selectedBillingItem.advertiser || '',
      campaignTitle: selectedBillingItem.title || ''
    };

    setPurchases(old => [order, ...old]);
    setPaymentStatus('Não pago — aguardando integração');

    if (selectedBillingItem.type === 'Impulsionamento de anúncio') {
      try {
        const { error } = await supabase.from('marketplace_promotions').insert({ listing_id: selectedBillingItem.listingId, owner_id: authUser.id, plan_name: selectedBillingItem.plan, amount: selectedBillingItem.amount, payment_status: 'pending', status: 'pending' });
        if (error) throw error;
        if (Platform.OS === 'web') globalThis.alert?.('Pedido de impulsionamento registrado. O anúncio só será destacado após a integração e confirmação do pagamento.');
        else Alert.alert('Pedido registrado', 'O anúncio só será destacado após a confirmação real do pagamento.');
        setSelectedBillingItem(null); setPromotionListing(null); setPage('myAds');
        return;
      } catch (error) {
        console.error('Erro ao registrar impulsionamento:', error);
        const message = error?.message || 'Tente novamente.';
        if (Platform.OS === 'web') globalThis.alert?.('Não foi possível registrar o pedido: ' + message);
        else Alert.alert('Erro no pedido', message);
        return;
      }
    }

    if (selectedBillingItem.type === 'Campanha MUVORA ADS') {
      const newAd = {
        id: 'local' + Date.now(),
        title: selectedBillingItem.title,
        description: adDescription.trim() || 'Conheça esta oferta na MUVORA.',
        advertiser: selectedBillingItem.advertiser,
        format: selectedBillingItem.format,
        icon: selectedBillingItem.format === 'Vídeo' ? '🎬' : '🖼️',
        plan: selectedBillingItem.plan,
        status: 'Aguardando pagamento e integração',
        color: '#16443F',
        duration: selectedBillingItem.duration,
        price: selectedBillingItem.price,
        mediaUri: selectedBillingItem.media?.uri,
        mediaType: selectedBillingItem.media?.type,
        fileName: selectedBillingItem.media?.fileName
      };

      setAds(old => [...old, newAd]);
      setCurrentAd(ads.length);

      setAdTitle('');
      setAdDescription('');
      setAdAdvertiser('');
      setAdFormat('Imagem');
      setAdPlan('Destaque');
      setSelectedMedia(null);
    }

    setSelectedBillingItem(null);

    Alert.alert(
      'Pedido demonstrativo registrado',
      'Este pedido não foi cobrado. O pagamento real ainda não está integrado.',
      [
        { text: 'Ver histórico', onPress: () => setPage('paymentHistory') },
        { text: 'Voltar ao início', onPress: goHome }
      ]
    );
  }

  function openSubscriptionCheckout(plan) {
    setSelectedBillingItem({
      id: 'subscription-' + Date.now(),
      type: 'Assinatura MUVORA',
      name: plan.name,
      description: `${plan.audience} · ${plan.period}`,
      price: plan.price,
      subscriptionId: plan.id
    });

    setPaymentMethod('Pix');
    setPage('checkout');
  }

  function updateAdStatus(id, status) {
    setAds(old =>
      old.map(ad => ad.id === id ? { ...ad, status } : ad)
    );

    Alert.alert(
      'Campanha atualizada',
      `Situação alterada para: ${status}.\n\nEsta mudança é apenas local.`
    );
  }

  function header(title, subtitle) {
    return (
      <View style={styles.pageHeader}>
        <Pressable onPress={() => {
          if (page === 'checkout') setPage('ads');
          else if (page === 'paymentHistory') setPage('profile');
          else if (page === 'editProfile') { setPage('home'); setActiveTab('Perfil'); }
          else goHome();
        }}>
          <Text style={styles.back}>← Voltar</Text>
        </Pressable>
        <Text style={styles.pageTitle}>{title}</Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
    );
  }

  function groupButton(group) {
    return (
      <Pressable
        key={group.id}
        style={styles.groupCard}
        onPress={() => openGroup(group)}
      >
        <Text style={styles.groupIcon}>{group.icon}</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.groupName}>{group.name}</Text>
          <Text style={styles.groupDescription}>{group.desc}</Text>
        </View>
        <Text style={styles.arrow}>›</Text>
      </Pressable>
    );
  }

  function renderAdMedia(ad, compact = false) {
    if (!ad.mediaUri) return null;
    const mediaStyle = compact ? styles.adMediaCompact : styles.adMedia;

    if (ad.mediaType === 'video' || ad.mediaType === 'Vídeo') {
      return <AdVideoPreview uri={ad.mediaUri} style={mediaStyle} />;
    }

    return (
      <Image
        source={{ uri: ad.mediaUri }}
        style={mediaStyle}
        resizeMode="cover"
      />
    );
  }

  function renderAdBanner() {
    if (!ads.length) return null;
    const ad = ads[currentAd % ads.length];

    return (
      <View style={[styles.adBanner, { backgroundColor: ad.color || C.darkGreen }]}>
        <View style={styles.adTopRow}>
          <Text style={styles.adLabel}>✦ PATROCINADO</Text>
          <Text style={styles.adFormat}>{ad.format}</Text>
        </View>

        {renderAdMedia(ad)}
        {!ad.mediaUri && <Text style={styles.adIcon}>{ad.icon}</Text>}

        <Text style={styles.adTitle}>{ad.title}</Text>
        <Text style={styles.adDescription}>{ad.description}</Text>
        <Text style={styles.adAdvertiser}>Anunciante: {ad.advertiser}</Text>

        <Pressable
          style={styles.adButton}
          onPress={() => Alert.alert(
            'Anúncio patrocinado',
            'Espaço demonstrativo. O destino e os cliques serão conectados posteriormente.'
          )}
        >
          <Text style={styles.adButtonText}>Saiba mais →</Text>
        </Pressable>

        <View style={styles.adDots}>
          {ads.map((item, index) => (
            <Pressable
              key={item.id}
              onPress={() => setCurrentAd(index)}
              style={[
                styles.adDot,
                currentAd % ads.length === index && styles.adDotActive
              ]}
            />
          ))}
        </View>
      </View>
    );
  }

  function productCard(product) {
    const hasImage = product.images && product.images.length > 0;
    const publicLocation = getPublicLocation(product);
    const isProperty = product.category === 'Imóveis';

    return (
      <Pressable
        key={product.id}
        style={styles.productCard}
        onPress={() => openProduct(product)}
      >
        {hasImage ? (
          <Image
            source={{ uri: product.images[0].uri }}
            style={styles.productCardImage}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.productIconBox}>
            <Text style={styles.productIcon}>{product.icon}</Text>
          </View>
        )}

        <View style={{ flex: 1 }}>
          {premiumListingIds.includes(String(product.id)) && (
            <Text style={styles.premiumTag}>✦ ANÚNCIO PREMIUM</Text>
          )}
          <Text style={styles.productTitle}>{product.title}</Text>
          <Text style={styles.productDescription}>
            {isProperty
              ? `${product.propertyPurpose || 'Imóvel'} · ${product.subcategory}`
              : `${product.category} · ${product.seller}`}
          </Text>
          <Text style={styles.productPrice}>
            {typeof product.price === 'number'
              ? product.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
              : product.price}
          </Text>
          {!!publicLocation && (
            <Text style={styles.productLocation}>📍 {publicLocation}</Text>
          )}
          {isProperty && (
            <Text style={styles.propertyMiniInfo}>
              🏠 {product.bedrooms || '—'} quartos · {product.area || '—'} m²
            </Text>
          )}
        </View>

        <Pressable onPress={() => toggleFavorite(product.id)} hitSlop={10}>
          <Text style={styles.favorite}>
            {favorites.includes(product.id) ? '♥' : '♡'}
          </Text>
        </Pressable>
      </Pressable>
    );
  }

  function renderHome() {
    const visibleGroups = groups.filter(g =>
      (g.name + g.desc).toLowerCase().includes(search.toLowerCase())
    );

    return (
      <>
        <View style={styles.welcome}>
          <Text style={styles.eyebrow}>DESCUBRA UM MUNDO DE POSSIBILIDADES</Text>
          <Text style={styles.welcomeTitle}>
            O que você está{"\n"}
            <Text style={{ color: C.green }}>procurando hoje?</Text>
          </Text>
        </View>

        <TextInput
          style={styles.search}
          placeholder="Buscar em toda a MUVORA..."
          placeholderTextColor="#82909B"
          value={search}
          onChangeText={setSearch}
        />

        <View style={styles.banner}>
          <Text style={styles.bannerEyebrow}>MUVORA</Text>
          <Text style={styles.bannerTitle}>Tudo se encontra aqui.</Text>
          <Text style={styles.bannerText}>
            Pessoas, negócios e oportunidades em um só lugar.
          </Text>
        </View>

        <View style={styles.adsHeading}>
          <View>
            <Text style={styles.sectionTitle}>MUVORA ADS</Text>
            <Text style={styles.subtitle}>Marcas e oportunidades em destaque</Text>
          </View>
          <Pressable onPress={() => setPage('ads')}>
            <Text style={styles.seeAll}>Anunciar →</Text>
          </Pressable>
        </View>

        {renderAdBanner()}

        <Text style={styles.sectionTitle}>Explore todos os grupos</Text>
        <Text style={styles.subtitle}>Escolha uma área para começar</Text>
        {visibleGroups.map(groupButton)}

        <View style={styles.adsHeading}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Destaques do Marketplace</Text>
            <Text style={styles.subtitle}>Anúncios com promoção ativa</Text>
          </View>
          <Pressable onPress={() => setPage('premiumListings')}>
            <Text style={styles.seeAll}>Ver todos →</Text>
          </Pressable>
        </View>
        {products.filter(product => premiumListingIds.includes(String(product.id))).slice(0, 5).length > 0
          ? products.filter(product => premiumListingIds.includes(String(product.id))).slice(0, 5).map(productCard)
          : <View style={styles.emptyCategory}>
              <Text style={styles.emptyCategoryIcon}>✦</Text>
              <Text style={styles.emptyCategoryTitle}>Em breve, novidades Premium</Text>
              <Text style={styles.emptyCategoryText}>Aqui aparecem anúncios com promoção ativa, inclusive destaques demonstrativos de teste.</Text>
            </View>
        }
      </>
    );
  }

  function renderPremiumListings() {
    const premiumProducts = products.filter(product =>
      premiumListingIds.includes(String(product.id))
    );
    return (
      <>
        {header('Anúncios Premium', 'Ofertas em destaque no Marketplace')}
        {premiumProducts.length > 0
          ? premiumProducts.map(productCard)
          : <View style={styles.emptyCategory}>
              <Text style={styles.emptyCategoryIcon}>✦</Text>
              <Text style={styles.emptyCategoryTitle}>Nenhum anúncio Premium ativo ainda</Text>
              <Text style={styles.emptyCategoryText}>Quando um vendedor ativar uma promoção, o anúncio aparecerá aqui. Os destaques de teste não geram cobrança.</Text>
            </View>
        }
      </>
    );
  }

  function renderMarketplace() {
    const filtered = products.filter(p => {
      const publicLocation = getPublicLocation(p);

      const matchesSearch = (
        p.title + p.category + p.subcategory + p.seller +
        publicLocation + (p.propertyPurpose || '')
      ).toLowerCase().includes(search.toLowerCase());

      const matchesFilter =
        selectedFilter === 'Todas' || p.category === selectedFilter;

      return matchesSearch && matchesFilter;
    });

    return (
      <>
        {header('Marketplace', 'Produtos, imóveis e oportunidades')}

        <Pressable style={styles.primaryButton} onPress={() => {
          setSelectedCategory('Eletrônicos');
          setSelectedSubcategory('Celulares');
          setPage('publish');
        }}>
          <Text style={styles.primaryButtonText}>＋ Criar anúncio</Text>
        </Pressable>

        <Pressable style={styles.propertyShortcut} onPress={() => {
          setSelectedGroup(groups.find(g => g.id === 'realestate'));
          setSelectedModuleCategory('');
          setPage('group');
        }}>
          <Text style={styles.propertyShortcutIcon}>🏠</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.propertyShortcutTitle}>Anúncios de imóveis</Text>
            <Text style={styles.propertyShortcutText}>
              Comprar, alugar ou anunciar casas, apartamentos e terrenos.
            </Text>
          </View>
          <Text style={styles.arrow}>›</Text>
        </Pressable>

        <TextInput
          style={styles.search}
          placeholder="Buscar produtos e imóveis..."
          placeholderTextColor="#82909B"
          value={search}
          onChangeText={setSearch}
        />

        <Text style={styles.sectionTitle}>Categorias</Text>

        <View style={styles.marketCategoryGrid}>
          <Pressable
            style={[
              styles.marketCategory,
              selectedFilter === 'Todas' && styles.marketCategorySelected
            ]}
            onPress={() => setSelectedFilter('Todas')}
          >
            <Text style={styles.marketCategoryIcon}>🌎</Text>
            <Text style={styles.marketCategoryText}>Todas</Text>
          </Pressable>

          {marketplaceCategories.map(category => (
            <Pressable
              key={category.name}
              style={[
                styles.marketCategory,
                selectedFilter === category.name && styles.marketCategorySelected
              ]}
              onPress={() => setSelectedFilter(category.name)}
            >
              <Text style={styles.marketCategoryIcon}>{category.icon}</Text>
              <Text style={styles.marketCategoryText}>{category.name}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Anúncios disponíveis</Text>
        <Text style={styles.subtitle}>
          {filtered.length} anúncio(s) encontrado(s)
        </Text>

        {filtered.length === 0
          ? <Text style={styles.empty}>Nenhum anúncio encontrado nesta categoria.</Text>
          : filtered.map(productCard)}
      </>
    );
  }

  function renderGroup() {
    if (!selectedGroup) return null;
    if (selectedGroup.id === 'marketplace') return renderMarketplace();

    const info = moduleContent[selectedGroup.id];
    if (!info) return null;
    if (selectedGroup.id === 'travel') return renderTravelHome();

    return (
      <>
        {header(info.title, selectedGroup.desc)}

        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>{selectedGroup.icon} {info.title}</Text>
          <Text style={styles.bannerText}>
            Explore as opções disponíveis na MUVORA.
          </Text>
        </View>

        {selectedGroup.id === 'realestate' && (
          <>
            <Text style={styles.sectionTitle}>O que você procura?</Text>
            <Text style={styles.subtitle}>
              Escolha a finalidade para encontrar um imóvel.
            </Text>
            <View style={styles.propertyPurposeGrid}>
              {propertyPurposes.map(purpose => (
                <Pressable
                  key={purpose}
                  style={styles.propertyPurposeCard}
                  onPress={() => openModuleCategory(
                    purpose === 'Venda' ? 'Comprar' :
                    purpose === 'Aluguel' ? 'Alugar' : 'Temporada'
                  )}
                >
                  <Text style={styles.propertyPurposeIcon}>
                    {purpose === 'Venda' ? '🔑' :
                      purpose === 'Aluguel' ? '📋' : '🏖️'}
                  </Text>
                  <Text style={styles.propertyPurposeText}>
                    {purpose === 'Venda' ? 'Comprar imóvel' :
                      purpose === 'Aluguel' ? 'Alugar imóvel' : 'Temporada'}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              style={styles.primaryButton}
              onPress={() => startPropertyPublish('Casas')}
            >
              <Text style={styles.primaryButtonText}>＋ Anunciar meu imóvel</Text>
            </Pressable>
          </>
        )}

        <Text style={styles.sectionTitle}>Explore categorias</Text>
        <Text style={styles.subtitle}>
          Escolha uma categoria para abrir sua página.
        </Text>

        {info.sections.map(item => (
          <Pressable
            key={item}
            style={styles.groupCard}
            onPress={() => openModuleCategory(item)}
          >
            <Text style={styles.groupIcon}>
              {moduleCategoryIcons[selectedGroup.id]?.[item] || selectedGroup.icon}
            </Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.groupName}>{item}</Text>
              <Text style={styles.groupDescription}>Ver opções e anúncios</Text>
            </View>
            <Text style={styles.arrow}>→</Text>
          </Pressable>
        ))}

        {selectedGroup.id !== 'realestate' && (
          <Pressable
            style={styles.primaryButton}
            onPress={() => openModuleCategory(info.sections[0])}
          >
            <Text style={styles.primaryButtonText}>{info.action}</Text>
          </Pressable>
        )}
      </>
    );
  }

  function renderRealEstateCategory() {
    const category = selectedModuleCategory;

    let filtered = products.filter(p => p.category === 'Imóveis');

    if (category === 'Comprar') {
      filtered = filtered.filter(p => p.propertyPurpose === 'Venda');
    } else if (category === 'Alugar') {
      filtered = filtered.filter(p => p.propertyPurpose === 'Aluguel');
    } else if (category === 'Temporada') {
      filtered = filtered.filter(p => p.propertyPurpose === 'Temporada');
    } else {
      filtered = filtered.filter(p => p.subcategory === category);
    }

    const title =
      category === 'Comprar' ? 'Imóveis à venda' :
      category === 'Alugar' ? 'Imóveis para alugar' :
      category === 'Temporada' ? 'Imóveis por temporada' :
      category;

    return (
      <>
        <View style={styles.pageHeader}>
          <Pressable onPress={backToGroup}>
            <Text style={styles.back}>← Voltar para Imóveis</Text>
          </Pressable>
          <Text style={styles.pageTitle}>{title}</Text>
          <Text style={styles.subtitle}>
            Encontre oportunidades de imóveis na MUVORA.
          </Text>
        </View>

        <Pressable
          style={styles.primaryButton}
          onPress={() => startPropertyPublish(category)}
        >
          <Text style={styles.primaryButtonText}>＋ Anunciar imóvel</Text>
        </Pressable>

        <TextInput
          style={styles.search}
          placeholder="Buscar imóvel por nome ou localização..."
          placeholderTextColor="#82909B"
          value={search}
          onChangeText={setSearch}
        />

        <Text style={styles.sectionTitle}>
          {filtered.length} imóvel(is) encontrado(s)
        </Text>

        {filtered.filter(p => {
          const location = getPublicLocation(p);
          return (
            p.title + p.subcategory + location
          ).toLowerCase().includes(search.toLowerCase());
        }).length === 0 ? (
          <View style={styles.emptyCategory}>
            <Text style={styles.emptyCategoryIcon}>🏠</Text>
            <Text style={styles.emptyCategoryTitle}>
              Ainda não há imóveis nesta categoria
            </Text>
            <Text style={styles.emptyCategoryText}>
              Quando alguém publicar um imóvel nesta categoria, ele aparecerá aqui.
              Você também pode cadastrar seu próprio imóvel.
            </Text>
          </View>
        ) : (
          filtered.filter(p => {
            const location = getPublicLocation(p);
            return (
              p.title + p.subcategory + location
            ).toLowerCase().includes(search.toLowerCase());
          }).map(productCard)
        )}

        <Pressable style={styles.secondaryButton} onPress={backToGroup}>
          <Text style={styles.secondaryButtonText}>Ver outras categorias de imóveis</Text>
        </Pressable>
      </>
    );
  }

  function renderModuleCategory() {
    if (!selectedGroup || !selectedModuleCategory) return renderGroup();

    const info = moduleContent[selectedGroup.id];
    if (!info) return renderGroup();

    if (selectedGroup.id === 'realestate') {
      return renderRealEstateCategory();
    }
    if (selectedGroup.id === 'travel') return renderTravelHome();

    const descriptions = {
      services: 'Encontre profissionais, prestadores de serviços e empresas que atendem sua região.',
      delivery: 'Descubra estabelecimentos de alimentação e opções de entrega disponíveis.',
      vehicles: 'Consulte opções de veículos, modelos e oportunidades de compra.',
      travel: 'Conheça destinos, hospedagens, pacotes e experiências de viagem.',
      community: 'Participe de grupos, acompanhe publicações e encontre pessoas com interesses em comum.',
      wallet: 'Consulte as opções e informações relacionadas à sua carteira MUVORA.'
    };

    const categoryIcon =
      moduleCategoryIcons[selectedGroup.id]?.[selectedModuleCategory] ||
      selectedGroup.icon;

    return (
      <>
        <View style={styles.pageHeader}>
          <Pressable onPress={backToGroup}>
            <Text style={styles.back}>← Voltar para {info.title}</Text>
          </Pressable>
          <Text style={styles.pageTitle}>{selectedModuleCategory}</Text>
          <Text style={styles.subtitle}>{info.title} · MUVORA</Text>
        </View>

        <View style={styles.moduleCategoryBanner}>
          <Text style={styles.moduleCategoryIcon}>{categoryIcon}</Text>
          <Text style={styles.moduleCategoryTitle}>{selectedModuleCategory}</Text>
          <Text style={styles.moduleCategoryDescription}>
            {descriptions[selectedGroup.id] || 'Explore esta categoria na MUVORA.'}
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Explore esta categoria</Text>

        <View style={styles.infoBox}>
          <Text style={styles.infoText}>Você está na categoria:</Text>
          <Text style={styles.moduleCategoryName}>{selectedModuleCategory}</Text>
          <Text style={styles.groupDescription}>Grupo: {info.title}</Text>
        </View>

        <View style={styles.emptyCategory}>
          <Text style={styles.emptyCategoryIcon}>🔎</Text>
          <Text style={styles.emptyCategoryTitle}>
            Ainda não há anúncios cadastrados
          </Text>
          <Text style={styles.emptyCategoryText}>
            Esta categoria já está disponível para navegação. Os anúncios,
            profissionais, estabelecimentos ou informações aparecerão aqui
            quando forem cadastrados e conectados ao sistema.
          </Text>
        </View>

        <Pressable style={styles.primaryButton} onPress={backToGroup}>
          <Text style={styles.primaryButtonText}>Ver outras categorias</Text>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={goHome}>
          <Text style={styles.secondaryButtonText}>Voltar ao início</Text>
        </Pressable>
      </>
    );
  }

  function renderProduct() {
    if (!selectedProduct) return null;

    const images = selectedProduct.images || [];
    const publicLocation = getPublicLocation(selectedProduct);
    const isProperty = selectedProduct.category === 'Imóveis';

    return (
      <>
        {header(
          isProperty ? 'Detalhes do imóvel' : 'Detalhes do anúncio',
          selectedProduct.category
        )}

        <View style={styles.detailBox}>
          {images.length > 0 ? (
            <View style={styles.productGallery}>
              <ScrollView
                horizontal
                nestedScrollEnabled
                directionalLockEnabled
                scrollEnabled
                showsHorizontalScrollIndicator
                style={styles.productGalleryScroll}
                contentContainerStyle={styles.productGalleryContent}
                decelerationRate="fast"
              >
                {images.map((img, index) => (
                  <Image
                    key={index}
                    source={{ uri: typeof img === 'string' ? img : img.uri }}
                    style={styles.productDetailImage}
                    resizeMode="contain"
                  />
                ))}
              </ScrollView>
              {images.length > 1 ? (
                <Text style={styles.galleryHint}>← Deslize para os lados para ver todas as fotos →</Text>
              ) : null}
            </View>
          ) : (
            <Text style={styles.detailIcon}>{selectedProduct.icon}</Text>
          )}

          <Text style={styles.pageTitle}>{selectedProduct.title}</Text>

          {isProperty && (
            <View style={styles.propertyTag}>
              <Text style={styles.propertyTagText}>
                {selectedProduct.propertyPurpose === 'Venda'
                  ? 'À VENDA'
                  : selectedProduct.propertyPurpose === 'Aluguel'
                    ? 'PARA ALUGAR'
                    : 'TEMPORADA'}
              </Text>
            </View>
          )}

          <Text style={styles.productPrice}>
            {typeof selectedProduct.price === 'number'
              ? selectedProduct.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
              : selectedProduct.price}
          </Text>
          <Text style={styles.subtitle}>{selectedProduct.description}</Text>
        </View>

        {isProperty ? (
          <>
            <Text style={styles.sectionTitle}>Características do imóvel</Text>
            <View style={styles.propertyDetailsGrid}>
              <View style={styles.propertyDetailItem}>
                <Text style={styles.propertyDetailIcon}>🛏️</Text>
                <Text style={styles.propertyDetailValue}>
                  {selectedProduct.bedrooms || '—'}
                </Text>
                <Text style={styles.propertyDetailLabel}>Quartos</Text>
              </View>
              <View style={styles.propertyDetailItem}>
                <Text style={styles.propertyDetailIcon}>🚿</Text>
                <Text style={styles.propertyDetailValue}>
                  {selectedProduct.bathrooms || '—'}
                </Text>
                <Text style={styles.propertyDetailLabel}>Banheiros</Text>
              </View>
              <View style={styles.propertyDetailItem}>
                <Text style={styles.propertyDetailIcon}>🚗</Text>
                <Text style={styles.propertyDetailValue}>
                  {selectedProduct.parkingSpaces || '—'}
                </Text>
                <Text style={styles.propertyDetailLabel}>Vagas</Text>
              </View>
              <View style={styles.propertyDetailItem}>
                <Text style={styles.propertyDetailIcon}>📐</Text>
                <Text style={styles.propertyDetailValue}>
                  {selectedProduct.area ? `${selectedProduct.area} m²` : '—'}
                </Text>
                <Text style={styles.propertyDetailLabel}>Área construída</Text>
              </View>
              <View style={styles.propertyDetailItem}>
                <Text style={styles.propertyDetailIcon}>🌳</Text>
                <Text style={styles.propertyDetailValue}>
                  {selectedProduct.landArea ? `${selectedProduct.landArea} m²` : '—'}
                </Text>
                <Text style={styles.propertyDetailLabel}>Área do terreno</Text>
              </View>
            </View>

            <View style={styles.infoBox}>
              <Text style={styles.infoText}>
                Tipo: {selectedProduct.subcategory || 'Não informado'}
              </Text>
              <Text style={styles.infoText}>
                Finalidade: {selectedProduct.propertyPurpose || 'Não informada'}
              </Text>
              <Text style={styles.infoText}>
                Condomínio: {selectedProduct.condominium || 'Não informado'}
              </Text>
              <Text style={styles.infoText}>
                IPTU: {selectedProduct.iptu || 'Não informado'}
              </Text>
              <Text style={styles.infoText}>
                Localização: {publicLocation || 'Não informada'}
              </Text>
            </View>
          </>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Informações do produto</Text>
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>Categoria: {selectedProduct.category}</Text>
              <Text style={styles.infoText}>Subcategoria: {selectedProduct.subcategory || 'Não informada'}</Text>
              <Text style={styles.infoText}>Estado: {selectedProduct.condition || 'Não informado'}</Text>
              <Text style={styles.infoText}>Localização: {publicLocation || 'Não informada'}</Text>
              <Text style={styles.infoText}>Tipo de vendedor: {selectedProduct.type}</Text>
            </View>
          </>
        )}

        <Text style={styles.sectionTitle}>Informações do anunciante</Text>

        <View style={styles.groupCard}>
          <Text style={styles.groupIcon}>👤</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.groupName}>{selectedProduct.seller}</Text>
            <Text style={styles.groupDescription}>{selectedProduct.type}</Text>
          </View>
        </View>

        <Pressable
          style={styles.primaryButton}
          onPress={() => openSellerWhatsApp(selectedProduct)}
        >
          <Text style={styles.primaryButtonText}>💬 Conversar pelo WhatsApp</Text>
        </Pressable>

        <Pressable
          style={styles.secondaryButton}
          onPress={() => toggleFavorite(selectedProduct.id)}
        >
          <Text style={styles.secondaryButtonText}>
            {favorites.includes(selectedProduct.id)
              ? '♥ Remover dos favoritos'
              : '♡ Adicionar aos favoritos'}
          </Text>
        </Pressable>
      </>
    );
  }

  function renderPublish() {
    const categoryInfo = marketplaceCategories.find(
      item => item.name === selectedCategory
    );
    const isProperty = selectedCategory === 'Imóveis';

    return (
      <>
        {header(
          isProperty ? 'Anunciar imóvel' : 'Criar anúncio',
          isProperty ? 'Venda ou alugue seu imóvel na MUVORA' : 'Venda na MUVORA'
        )}

        {isProperty && (
          <View style={styles.propertyIntro}>
            <Text style={styles.propertyIntroIcon}>🏠</Text>
            <Text style={styles.propertyIntroTitle}>Seu imóvel na MUVORA</Text>
            <Text style={styles.propertyIntroText}>
              Cadastre casas, apartamentos, terrenos, sítios, chácaras e imóveis comerciais.
            </Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>
          {isProperty ? 'Fotos do imóvel' : 'Fotos do produto'}
        </Text>
        <Text style={styles.subtitle}>
          Adicione até 8 imagens para apresentar seu anúncio.
        </Text>

        <Pressable style={styles.photoPicker} onPress={pickProductImages}>
          <Text style={styles.photoPickerIcon}>📷</Text>
          <Text style={styles.photoPickerText}>Selecionar fotos da galeria</Text>
          <Text style={styles.subtitle}>{productImages.length}/8 fotos selecionadas</Text>
        </Pressable>

        {productImages.length > 0 && (
          <ScrollView
            horizontal
            nestedScrollEnabled
            directionalLockEnabled
            scrollEnabled
            showsHorizontalScrollIndicator
            style={styles.editPhotoScroll}
            contentContainerStyle={styles.editPhotoScrollContent}
          >
            {productImages.map((img, index) => (
              <View style={styles.productImagePreview} key={index}>
                <Image source={{ uri: img.uri }} style={styles.productPreviewImage} />
                <Pressable
                  style={styles.removePhoto}
                  onPress={() => removeProductImage(index)}
                >
                  <Text style={styles.removePhotoText}>×</Text>
                </Pressable>
              </View>
            ))}
          </ScrollView>
        )}

        <Text style={styles.sectionTitle}>Quem está anunciando?</Text>
        <View style={styles.chips}>
          {['Pessoa física', 'Loja'].map(type => (
            <Pressable
              key={type}
              style={[styles.chip, sellerType === type && styles.chipSelected]}
              onPress={() => setSellerType(type)}
            >
              <Text style={styles.chipText}>{type}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.fieldLabel}>
          {isProperty ? 'Título do imóvel' : 'Título do anúncio'}
        </Text>
        <TextInput
          style={styles.input}
          placeholder={
            isProperty
              ? 'Ex.: Casa com 3 quartos no bairro Centro'
              : 'Ex.: Smartphone em ótimo estado'
          }
          placeholderTextColor="#82909B"
          value={newTitle}
          onChangeText={setNewTitle}
        />

        <Text style={styles.sectionTitle}>
          {isProperty ? 'Tipo de imóvel' : 'Categoria do produto'}
        </Text>

        <View style={styles.categorySelector}>
          {marketplaceCategories.map(category => (
            <Pressable
              key={category.name}
              style={[
                styles.categoryOption,
                selectedCategory === category.name && styles.categoryOptionSelected
              ]}
              onPress={() => changeMarketplaceCategory(category.name)}
            >
              <Text style={styles.categoryOptionText}>
                {category.icon} {category.name}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.fieldLabel}>Subcategoria / tipo</Text>
        <Text style={styles.subtitle}>
          {isProperty
            ? 'Escolha o tipo de imóvel que está anunciando.'
            : 'Escolha o tipo de produto que está anunciando.'}
        </Text>

        <View style={styles.chips}>
          {(categoryInfo?.subcategories || []).map(sub => (
            <Pressable
              key={sub}
              style={[
                styles.chip,
                styles.subcategoryChip,
                selectedSubcategory === sub && styles.chipSelected
              ]}
              onPress={() => setSelectedSubcategory(sub)}
            >
              <Text style={styles.subcategoryIcon}>
                {subcategoryIcons[sub] || '📦'}
              </Text>
              <Text style={styles.chipText}>{sub}</Text>
            </Pressable>
          ))}
        </View>

        {isProperty ? (
          <>
            <Text style={styles.sectionTitle}>Finalidade do anúncio</Text>
            <View style={styles.propertyPurposeGrid}>
              {propertyPurposes.map(purpose => (
                <Pressable
                  key={purpose}
                  style={[
                    styles.propertyPurposeOption,
                    propertyPurpose === purpose && styles.propertyPurposeSelected
                  ]}
                  onPress={() => setPropertyPurpose(purpose)}
                >
                  <Text style={styles.propertyPurposeOptionIcon}>
                    {purpose === 'Venda' ? '🔑' :
                      purpose === 'Aluguel' ? '📋' : '🏖️'}
                  </Text>
                  <Text style={styles.propertyPurposeOptionText}>{purpose}</Text>
                  {propertyPurpose === purpose && (
                    <Text style={styles.propertyCheck}>✓</Text>
                  )}
                </Pressable>
              ))}
            </View>

            <Text style={styles.sectionTitle}>Características do imóvel</Text>

            <Text style={styles.fieldLabel}>Quantidade de quartos</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: 3"
              placeholderTextColor="#82909B"
              keyboardType="numeric"
              value={propertyBedrooms}
              onChangeText={setPropertyBedrooms}
            />

            <Text style={styles.fieldLabel}>Quantidade de banheiros</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: 2"
              placeholderTextColor="#82909B"
              keyboardType="numeric"
              value={propertyBathrooms}
              onChangeText={setPropertyBathrooms}
            />

            <Text style={styles.fieldLabel}>Vagas de garagem</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: 2"
              placeholderTextColor="#82909B"
              keyboardType="numeric"
              value={propertyParking}
              onChangeText={setPropertyParking}
            />

            <Text style={styles.fieldLabel}>Área construída (m²)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: 120"
              placeholderTextColor="#82909B"
              keyboardType="numeric"
              value={propertyArea}
              onChangeText={setPropertyArea}
            />

            <Text style={styles.fieldLabel}>Área do terreno (m²)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: 300"
              placeholderTextColor="#82909B"
              keyboardType="numeric"
              value={propertyAreaLand}
              onChangeText={setPropertyAreaLand}
            />

            <Text style={styles.fieldLabel}>Valor do condomínio (opcional)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: R$ 450,00"
              placeholderTextColor="#82909B"
              keyboardType="numeric"
              value={propertyCondominium}
              onChangeText={value => setPropertyCondominium(formatCurrencyInput(value))}
            />

            <Text style={styles.fieldLabel}>Valor do IPTU (opcional)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: R$ 1.200,00"
              placeholderTextColor="#82909B"
              keyboardType="numeric"
              value={propertyIptu}
              onChangeText={value => setPropertyIptu(formatCurrencyInput(value))}
            />
          </>
        ) : (
          <>
            <Text style={styles.fieldLabel}>Estado do produto</Text>
            <View style={styles.chips}>
              {['Novo', 'Usado', 'Seminovo'].map(condition => (
                <Pressable
                  key={condition}
                  style={[
                    styles.chip,
                    productCondition === condition && styles.chipSelected
                  ]}
                  onPress={() => setProductCondition(condition)}
                >
                  <Text style={styles.chipText}>{condition}</Text>
                </Pressable>
              ))}
            </View>
          </>
        )}

        <Text style={styles.fieldLabel}>Descrição</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          placeholder={
            isProperty
              ? 'Descreva o imóvel, localização, acabamento, diferenciais e condições...'
              : 'Descreva seu produto, características e condições...'
          }
          placeholderTextColor="#82909B"
          value={newDescription}
          onChangeText={setNewDescription}
          multiline
        />

        <Text style={styles.fieldLabel}>
          {isProperty ? 'Preço do imóvel / aluguel' : 'Preço em reais'}
        </Text>
        <TextInput
          style={styles.input}
          placeholder="R$ 0,00"
          placeholderTextColor="#82909B"
          keyboardType="numeric"
          value={newPrice}
          onChangeText={value => setNewPrice(formatCurrencyInput(value))}
        />

        <Text style={styles.fieldLabel}>WhatsApp do anunciante</Text>
        <Text style={styles.subtitle}>
          Informe seu número com DDD para que os interessados possam entrar em contato.
        </Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: (69) 99999-9999"
          placeholderTextColor="#82909B"
          keyboardType="phone-pad"
          value={sellerWhatsApp}
          onChangeText={setSellerWhatsApp}
        />

        <Text style={styles.sectionTitle}>Localização do anúncio</Text>
        <Text style={styles.subtitle}>
          Use o GPS para preencher o endereço automaticamente ou digite os dados manualmente.
        </Text>
        <Text style={styles.subtitle}>
          No navegador, as coordenadas são consultadas no Photon/OpenStreetMap para localizar o endereço.
        </Text>

        <Pressable
          style={styles.secondaryButton}
          onPress={getRealLocation}
          disabled={isGettingLocation}
        >
          <Text style={styles.secondaryButtonText}>
            {isGettingLocation
              ? 'Obtendo localização...'
              : '📍 Usar minha localização atual'}
          </Text>
        </Pressable>

        <Text style={styles.fieldLabel}>Rua / Avenida</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: Avenida Brasil"
          placeholderTextColor="#82909B"
          value={addressStreet}
          onChangeText={setAddressStreet}
        />

        <Text style={styles.fieldLabel}>Número</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: 1250"
          placeholderTextColor="#82909B"
          value={addressNumber}
          onChangeText={setAddressNumber}
        />

        <Text style={styles.fieldLabel}>CEP</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: 76800-000"
          placeholderTextColor="#82909B"
          value={addressZip}
          onChangeText={setAddressZip}
          keyboardType="numeric"
          maxLength={9}
        />

        <Text style={styles.fieldLabel}>Bairro</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: Centro"
          placeholderTextColor="#82909B"
          value={addressNeighborhood}
          onChangeText={setAddressNeighborhood}
        />

        <Text style={styles.fieldLabel}>Cidade *</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: Porto Velho"
          placeholderTextColor="#82909B"
          value={addressCity}
          onChangeText={setAddressCity}
        />

        <Text style={styles.fieldLabel}>Estado (UF ou nome) *</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: RO ou Rondônia"
          placeholderTextColor="#82909B"
          value={addressState}
          onChangeText={setAddressState}
        />

        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            * Cidade e estado são obrigatórios. Rua, número, CEP e bairro são opcionais.
            O endereço completo fica nos dados internos; somente bairro, cidade e estado
            são exibidos publicamente. {editingListing ? 'Você está alterando um anúncio já publicado.' : 'As informações e fotos serão salvas no Marketplace.'}
          </Text>
        </View>

        <Pressable style={styles.primaryButton} onPress={publishDemo} disabled={savingListing}>
          <Text style={styles.primaryButtonText}>
            {savingListing ? 'Salvando...' : editingListing ? 'Salvar alterações' : isProperty ? 'Publicar imóvel' : 'Publicar anúncio'}
          </Text>
        </Pressable>
        {editingListing ? <Pressable style={styles.secondaryButton} onPress={cancelEditListing}><Text style={styles.secondaryButtonText}>Cancelar edição</Text></Pressable> : null}
      </>
    );
  }

  async function loadTravelData() {
    setTravelLoading(true);
    try {
      // getSession() não gera AuthSessionMissingError quando o visitante
      // ainda não entrou; nesse caso, apenas retorna session: null.
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      setTravelAuthUser(sessionData?.session?.user || null);
      const [destinationsResult, offersResult] = await Promise.all([
        supabase
          .from('travel_destinations')
          .select('id,name,country,state,city,description,image_url')
          .eq('is_active', true)
          .order('name'),
        supabase
          .from('travel_offers')
          .select('id,owner_id,destination_id,title,description,price,departure_date,return_date,available_slots,status,created_at')
          .eq('status', 'active')
          .gt('available_slots', 0)
          .order('created_at', { ascending: false })
      ]);

      if (destinationsResult.error) throw destinationsResult.error;
      if (offersResult.error) throw offersResult.error;

      const loadedDestinations = destinationsResult.data || [];
      setTravelDestinations(loadedDestinations);
      setTravelDestinationId(old => old || loadedDestinations[0]?.id || '');
      setTravelOffers(offersResult.data || []);
    } catch (error) {
      Alert.alert('Viagens', error?.message || 'Não foi possível carregar as viagens.');
    } finally {
      setTravelLoading(false);
    }
  }

  async function loadMyTravelOffers() {
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!userData?.user) {
        Alert.alert('Entre na sua conta', 'Para consultar suas ofertas, é necessário estar autenticado na MUVORA.');
        return;
      }
      const { data, error } = await supabase
        .from('travel_offers')
        .select('id,owner_id,destination_id,title,description,price,departure_date,return_date,available_slots,status,created_at')
        .eq('owner_id', userData.user.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setMyTravelOffers(data || []);
      setPage('myTravelOffers');
    } catch (error) {
      Alert.alert('Minhas viagens', error?.message || 'Não foi possível carregar suas ofertas.');
    }
  }

  async function loadMyTravelBookings() {
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!userData?.user) {
        Alert.alert('Entre na sua conta', 'Para consultar suas reservas, é necessário estar autenticado na MUVORA.');
        return;
      }
      const { data, error } = await supabase
        .from('travel_bookings')
        .select('id,offer_id,customer_id,quantity,unit_price,total,status,created_at,travel_offers(title,departure_date,return_date,destination_id)')
        .eq('customer_id', userData.user.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setMyTravelBookings(data || []);
      setPage('myTravelBookings');
    } catch (error) {
      Alert.alert('Minhas reservas', error?.message || 'Não foi possível carregar suas reservas.');
    }
  }

  async function loadTravelOwnerBookings() {
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!userData?.user) {
        Alert.alert('Entre na sua conta', 'Para gerenciar reservas das suas ofertas, é necessário estar autenticado na MUVORA.');
        return;
      }
      const { data: offers, error: offersError } = await supabase
        .from('travel_offers')
        .select('id,title')
        .eq('owner_id', userData.user.id);
      if (offersError) throw offersError;
      const offerIds = (offers || []).map(item => item.id);
      if (!offerIds.length) {
        setTravelOwnerBookings([]);
        setPage('travelOwnerBookings');
        return;
      }
      const { data, error } = await supabase
        .from('travel_bookings')
        .select('id,offer_id,customer_id,quantity,unit_price,total,status,created_at')
        .in('offer_id', offerIds)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setTravelOwnerBookings((data || []).map(booking => ({
        ...booking,
        offer_title: offers.find(item => item.id === booking.offer_id)?.title || 'Viagem'
      })));
      setPage('travelOwnerBookings');
    } catch (error) {
      Alert.alert('Reservas recebidas', error?.message || 'Não foi possível carregar as reservas recebidas.');
    }
  }

  async function signInTravelAccount() {
    if (!travelAuthEmail.trim() || !travelAuthPassword) {
      Alert.alert('Informe seus dados', 'Digite seu e-mail e sua senha.');
      return;
    }
    try {
      setTravelSaving(true);
      const { data, error } = await supabase.auth.signInWithPassword({
        email: travelAuthEmail.trim(),
        password: travelAuthPassword
      });
      if (error) throw error;
      setTravelAuthUser(data.user || null);
      setTravelAuthPassword('');
      Alert.alert('Login realizado', 'Sua conta foi conectada à área de viagens.');
      await loadTravelData();
    } catch (error) {
      Alert.alert('Não foi possível entrar', error?.message || 'Confira seu e-mail e sua senha.');
    } finally {
      setTravelSaving(false);
    }
  }

  async function registerTravelAccount() {
    if (!travelAuthEmail.trim() || travelAuthPassword.length < 6) {
      Alert.alert('Dados inválidos', 'Informe um e-mail válido e uma senha com pelo menos 6 caracteres.');
      return;
    }
    try {
      setTravelSaving(true);
      const { data, error } = await supabase.auth.signUp({
        email: travelAuthEmail.trim(),
        password: travelAuthPassword
      });
      if (error) throw error;
      if (data.session) {
        setTravelAuthUser(data.user || null);
        setTravelAuthPassword('');
        Alert.alert('Conta criada', 'Sua conta foi criada e você já pode usar a área de viagens.');
        await loadTravelData();
      } else {
        Alert.alert('Confirme seu e-mail', 'A conta foi solicitada. Verifique seu e-mail para confirmar o cadastro e depois entre na MUVORA.');
      }
    } catch (error) {
      Alert.alert('Não foi possível criar a conta', error?.message || 'Verifique os dados e tente novamente.');
    } finally {
      setTravelSaving(false);
    }
  }

  async function sendTravelPasswordRecovery() {
    if (!travelAuthEmail.trim()) {
      Alert.alert('Informe seu e-mail', 'Digite o e-mail cadastrado para receber o link de recuperação.');
      return;
    }
    try {
      setTravelSaving(true);
      const { error } = await supabase.auth.resetPasswordForEmail(travelAuthEmail.trim(), {
        redirectTo: 'https://stalwart-zabaione-d4b57e.netlify.app'
      });
      if (error) throw error;
      Alert.alert('E-mail enviado', 'Confira sua caixa de entrada, Spam e Promoções. Abra o link pelo Expo Go para cadastrar uma nova senha.');
    } catch (error) {
      Alert.alert('Não foi possível enviar', error?.message || 'Tente novamente mais tarde.');
    } finally {
      setTravelSaving(false);
    }
  }

  async function saveTravelNewPassword() {
    if (travelNewPassword.length < 6) {
      Alert.alert('Senha muito curta', 'A nova senha precisa ter pelo menos 6 caracteres.');
      return;
    }
    if (travelNewPassword !== travelConfirmPassword) {
      Alert.alert('Senhas diferentes', 'Digite a mesma senha nos dois campos.');
      return;
    }
    try {
      setTravelSaving(true);
      const { data, error } = await supabase.auth.updateUser({ password: travelNewPassword });
      if (error) throw error;
      setTravelAuthUser(data.user || null);
      setTravelNewPassword('');
      setTravelConfirmPassword('');
      setTravelAuthPassword('');
      setTravelRecoveryMode(false);
      Alert.alert('Senha atualizada', 'Sua senha foi alterada. Agora você já pode acessar a área de Viagens.');
      await loadTravelData();
    } catch (error) {
      Alert.alert('Não foi possível alterar a senha', error?.message || 'Abra novamente o link de recuperação e tente outra vez.');
    } finally {
      setTravelSaving(false);
    }
  }

  async function signOutTravelAccount() {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setTravelAuthUser(null);
      Alert.alert('Sessão encerrada', 'Você saiu da conta nesta área.');
    } catch (error) {
      Alert.alert('Erro ao sair', error?.message || 'Não foi possível encerrar a sessão.');
    }
  }

  function openTravelHome() {
    setSelectedGroup(groups.find(item => item.id === 'travel'));
    setSelectedModuleCategory('');
    setPage('group');
    setActiveTab('Buscar');
    loadTravelData();
  }

  async function startTravelPublish() {
    try {
      // A publicação exige login. Sem sessão, permanece na página de Viagens,
      // onde o visitante pode entrar ou criar uma conta.
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const user = data?.session?.user || null;
      setTravelAuthUser(user);

      if (!user) {
        setPage('group');
        Alert.alert(
          'Entre na sua conta',
          'Para publicar uma viagem, entre ou crie sua conta nos campos exibidos nesta tela.'
        );
        return;
      }

      setTravelTitle('');
      setTravelDescription('');
      setTravelPrice('');
      setTravelDepartureDate('');
      setTravelReturnDate('');
      setTravelSlots('1');
      setTravelDestinationId(travelDestinations[0]?.id || '');
      setPage('travelPublish');
      if (!travelDestinations.length) await loadTravelData();
    } catch (error) {
      Alert.alert('Não foi possível verificar sua conta', error?.message || 'Tente entrar novamente.');
    }
  }

  function parseTravelPrice(value) {
    const normalized = String(value || '').trim().replace(/\s/g, '').replace(/R\$/gi, '').replace(/\./g, '').replace(',', '.');
    return Number(normalized);
  }

  async function publishTravelOffer() {
    const price = parseTravelPrice(travelPrice);
    const slots = Number.parseInt(travelSlots, 10);
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    if (!travelDestinationId || !travelTitle.trim() || !travelPrice.trim()) {
      Alert.alert('Dados incompletos', 'Selecione o destino e informe o título e o preço da viagem.');
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      Alert.alert('Preço inválido', 'Informe um preço válido. Exemplo: 850,00.');
      return;
    }
    if (!Number.isInteger(slots) || slots < 1) {
      Alert.alert('Vagas inválidas', 'Informe pelo menos uma vaga disponível.');
      return;
    }
    if (travelDepartureDate && !datePattern.test(travelDepartureDate)) {
      Alert.alert('Data inválida', 'Use o formato AAAA-MM-DD na data de ida.');
      return;
    }
    if (travelReturnDate && !datePattern.test(travelReturnDate)) {
      Alert.alert('Data inválida', 'Use o formato AAAA-MM-DD na data de volta.');
      return;
    }
    if (travelDepartureDate && travelReturnDate && travelReturnDate < travelDepartureDate) {
      Alert.alert('Datas inválidas', 'A data de volta não pode ser anterior à data de ida.');
      return;
    }

    setTravelSaving(true);
    try {
      // getSession() é a verificação correta para tratar visitante sem login.
      // getUser() pode retornar AuthSessionMissingError quando não há sessão.
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const authenticatedUser = sessionData?.session?.user || null;
      setTravelAuthUser(authenticatedUser);
      if (!authenticatedUser) {
        setPage('group');
        Alert.alert(
          'Entre na sua conta',
          'Sua viagem ainda não foi enviada. Entre ou crie sua conta na tela de Viagens e tente novamente.'
        );
        return;
      }

      const { data, error } = await supabase
        .from('travel_offers')
        .insert({
          owner_id: authenticatedUser.id,
          destination_id: travelDestinationId,
          title: travelTitle.trim(),
          description: travelDescription.trim() || null,
          price,
          departure_date: travelDepartureDate || null,
          return_date: travelReturnDate || null,
          available_slots: slots
        })
        .select('id,title,status,available_slots')
        .single();
      if (error) throw error;

      Alert.alert(
        'Oferta enviada!',
        `A viagem "${data.title}" foi cadastrada com status ${data.status}. Ela aparecerá na lista pública depois de ser ativada pelo fluxo administrativo autorizado.`,
        [{ text: 'OK', onPress: () => { setPage('group'); loadTravelData(); } }]
      );
    } catch (error) {
      Alert.alert('Não foi possível publicar', error?.message || 'Ocorreu um erro ao cadastrar a viagem.');
    } finally {
      setTravelSaving(false);
    }
  }

  async function bookTravelOffer(offer) {
    if (!offer) return;
    const quantity = Number.parseInt(travelQuantity, 10);
    if (!Number.isInteger(quantity) || quantity < 1) {
      Alert.alert('Quantidade inválida', 'Informe uma quantidade de pessoas válida.');
      return;
    }
    if (quantity > Number(offer.available_slots)) {
      Alert.alert('Vagas insuficientes', 'A quantidade solicitada é maior que as vagas disponíveis.');
      return;
    }

    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!userData?.user) {
        Alert.alert('Entre na sua conta', 'Para reservar uma viagem, é necessário estar autenticado na MUVORA.');
        return;
      }
      if (offer.owner_id === userData.user.id) {
        Alert.alert('Ação não permitida', 'Você não pode reservar sua própria oferta.');
        return;
      }

      setTravelSaving(true);
      const { data, error } = await supabase
        .from('travel_bookings')
        .insert({
          offer_id: offer.id,
          customer_id: userData.user.id,
          quantity,
          unit_price: 0,
          total: 0
        })
        .select('id,status,quantity,total')
        .single();
      if (error) throw error;

      Alert.alert('Reserva solicitada!', `Sua solicitação foi registrada. Status: ${data.status}. Total calculado pelo sistema: R$ ${Number(data.total).toFixed(2).replace('.', ',')}.`);
      setTravelQuantity('1');
      setPage('group');
      await loadTravelData();
    } catch (error) {
      Alert.alert('Não foi possível reservar', error?.message || 'A oferta pode não ter mais vagas disponíveis. Atualize a lista e tente novamente.');
    } finally {
      setTravelSaving(false);
    }
  }

  async function changeTravelBookingStatus(booking, nextStatus, isOwner = false) {
    const message = nextStatus === 'cancelled'
      ? 'Deseja realmente cancelar esta reserva?'
      : `Deseja alterar o status para ${nextStatus}?`;
    Alert.alert('Confirmar ação', message, [
      { text: 'Voltar', style: 'cancel' },
      {
        text: 'Confirmar',
        onPress: async () => {
          try {
            setTravelSaving(true);
            const { error } = await supabase
              .from('travel_bookings')
              .update({ status: nextStatus })
              .eq('id', booking.id);
            if (error) throw error;
            Alert.alert('Reserva atualizada', 'O status foi atualizado.');
            if (isOwner) await loadTravelOwnerBookings();
            else await loadMyTravelBookings();
            await loadTravelData();
          } catch (error) {
            Alert.alert('Não foi possível atualizar', error?.message || 'A alteração foi recusada pelas regras de segurança.');
          } finally {
            setTravelSaving(false);
          }
        }
      }
    ]);
  }

  function travelOfferCard(offer) {
    const destination = travelDestinations.find(item => item.id === offer.destination_id);
    const place = destination
      ? [destination.city, destination.state, destination.country].filter(Boolean).join(' - ')
      : 'Destino não informado';
    return (
      <Pressable key={offer.id} style={styles.infoBox} onPress={() => {
        setSelectedTravelOffer(offer);
        setPage('travelDetail');
      }}>
        <Text style={styles.groupName}>✈️ {offer.title}</Text>
        <Text style={styles.groupDescription}>{place}</Text>
        <Text style={styles.productPrice}>R$ {Number(offer.price).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
        <Text style={styles.infoText}>📅 Ida: {offer.departure_date || 'A combinar'} · Volta: {offer.return_date || 'A combinar'}</Text>
        <Text style={styles.infoText}>🎟️ {offer.available_slots} vaga(s) disponível(is)</Text>
        <Text style={{ color: C.green, fontWeight: '800', marginTop: 8 }}>Ver detalhes →</Text>
      </Pressable>
    );
  }

  function renderTravelHome() {
    return (
      <>
        {header('Viagens e Turismo', 'Descubra destinos, pacotes e experiências na MUVORA')}
        {travelRecoveryMode ? (
          <View style={styles.infoBox}>
            <Text style={styles.groupName}>🔐 Criar nova senha</Text>
            <Text style={styles.noticeText}>Digite sua nova senha para recuperar o acesso à sua conta.</Text>
            <Text style={styles.fieldLabel}>Nova senha</Text>
            <TextInput style={styles.input} placeholder="Mínimo de 6 caracteres" placeholderTextColor="#82909B" value={travelNewPassword} onChangeText={setTravelNewPassword} secureTextEntry />
            <Text style={styles.fieldLabel}>Confirmar nova senha</Text>
            <TextInput style={styles.input} placeholder="Digite a senha novamente" placeholderTextColor="#82909B" value={travelConfirmPassword} onChangeText={setTravelConfirmPassword} secureTextEntry />
            <Pressable style={styles.primaryButton} disabled={travelSaving} onPress={saveTravelNewPassword}><Text style={styles.primaryButtonText}>{travelSaving ? 'Salvando...' : 'Salvar nova senha'}</Text></Pressable>
          </View>
        ) : !travelAuthUser ? (
          <View style={styles.infoBox}>
            <Text style={styles.groupName}>Entre ou crie sua conta para publicar e reservar</Text>
            <Text style={styles.fieldLabel}>E-mail</Text>
            <TextInput style={styles.input} placeholder="seu@email.com" placeholderTextColor="#82909B" value={travelAuthEmail} onChangeText={setTravelAuthEmail} keyboardType="email-address" autoCapitalize="none" />
            <Text style={styles.fieldLabel}>Senha</Text>
            <TextInput style={styles.input} placeholder="Mínimo de 6 caracteres" placeholderTextColor="#82909B" value={travelAuthPassword} onChangeText={setTravelAuthPassword} secureTextEntry />
            <Pressable style={styles.primaryButton} disabled={travelSaving} onPress={signInTravelAccount}><Text style={styles.primaryButtonText}>{travelSaving ? 'Aguarde...' : 'Entrar'}</Text></Pressable>
            <Pressable style={styles.secondaryButton} disabled={travelSaving} onPress={registerTravelAccount}><Text style={styles.secondaryButtonText}>Criar conta</Text></Pressable>
            <Pressable disabled={travelSaving} onPress={sendTravelPasswordRecovery} style={{ paddingVertical: 12, alignItems: 'center' }}><Text style={{ color: C.green, fontWeight: '800' }}>Esqueci minha senha</Text></Pressable>
            <Text style={styles.noticeText}>O cadastro pode exigir confirmação do e-mail, conforme as configurações de autenticação do Supabase.</Text>
          </View>
        ) : (
          <View style={styles.infoBox}>
            <Text style={styles.groupName}>Conectado: {travelAuthUser.email || 'Conta MUVORA'}</Text>
            <Pressable onPress={signOutTravelAccount}><Text style={[styles.back, { marginTop: 8 }]}>Sair desta conta</Text></Pressable>
          </View>
        )}
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>✈️ Sua próxima viagem começa aqui</Text>
          <Text style={styles.bannerText}>Encontre ofertas de viagem ou publique sua própria experiência para outras pessoas reservarem.</Text>
        </View>
        <Pressable style={styles.primaryButton} onPress={startTravelPublish}>
          <Text style={styles.primaryButtonText}>＋ Publicar uma viagem</Text>
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={loadMyTravelOffers}>
          <Text style={styles.secondaryButtonText}>Minhas ofertas de viagem</Text>
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={loadMyTravelBookings}>
          <Text style={styles.secondaryButtonText}>Minhas reservas</Text>
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={loadTravelOwnerBookings}>
          <Text style={styles.secondaryButtonText}>Reservas recebidas nas minhas ofertas</Text>
        </Pressable>
        <Text style={styles.sectionTitle}>Viagens disponíveis</Text>
        {travelLoading ? <Text style={styles.empty}>Carregando ofertas...</Text> : null}
        {!travelLoading && travelOffers.length === 0 ? (
          <View style={styles.emptyCategory}>
            <Text style={styles.emptyCategoryIcon}>🧳</Text>
            <Text style={styles.emptyCategoryTitle}>Nenhuma viagem ativa no momento</Text>
            <Text style={styles.emptyCategoryText}>As ofertas aparecerão aqui depois de serem publicadas e ativadas.</Text>
          </View>
        ) : travelOffers.map(travelOfferCard)}
        <Pressable style={styles.secondaryButton} onPress={goHome}>
          <Text style={styles.secondaryButtonText}>Voltar ao início</Text>
        </Pressable>
      </>
    );
  }

  function renderTravelPublish() {
    return (
      <>
        {header('Publicar viagem', 'Cadastre uma oferta para receber solicitações de reserva')}
        <Pressable onPress={() => setPage('group')}><Text style={styles.back}>← Voltar para Viagens</Text></Pressable>
        <Text style={styles.fieldLabel}>Destino</Text>
        {travelDestinations.length === 0 ? (
          <View style={styles.notice}><Text style={styles.noticeText}>Não há destinos ativos cadastrados. Cadastre um destino ativo no Supabase antes de publicar.</Text></View>
        ) : (
          <View style={styles.categorySelector}>
            {travelDestinations.map(destination => (
              <Pressable key={destination.id} style={[styles.categoryOption, travelDestinationId === destination.id && styles.categoryOptionSelected]} onPress={() => setTravelDestinationId(destination.id)}>
                <Text style={styles.categoryOptionText}>{destination.name}{destination.city ? ` · ${destination.city}` : ''}</Text>
              </Pressable>
            ))}
          </View>
        )}
        <Text style={styles.fieldLabel}>Título da viagem</Text>
        <TextInput style={styles.input} placeholder="Ex.: Pacote de fim de semana em Porto Velho" placeholderTextColor="#82909B" value={travelTitle} onChangeText={setTravelTitle} />
        <Text style={styles.fieldLabel}>Descrição</Text>
        <TextInput style={[styles.input, styles.multiline]} placeholder="Descreva o que está incluído na viagem..." placeholderTextColor="#82909B" value={travelDescription} onChangeText={setTravelDescription} multiline />
        <Text style={styles.fieldLabel}>Preço por pessoa (R$)</Text>
        <TextInput style={styles.input} placeholder="Ex.: 850,00" placeholderTextColor="#82909B" value={travelPrice} onChangeText={setTravelPrice} keyboardType="decimal-pad" />
        <Text style={styles.fieldLabel}>Data de ida (opcional · AAAA-MM-DD)</Text>
        <TextInput style={styles.input} placeholder="2027-01-15" placeholderTextColor="#82909B" value={travelDepartureDate} onChangeText={setTravelDepartureDate} />
        <Text style={styles.fieldLabel}>Data de volta (opcional · AAAA-MM-DD)</Text>
        <TextInput style={styles.input} placeholder="2027-01-20" placeholderTextColor="#82909B" value={travelReturnDate} onChangeText={setTravelReturnDate} />
        <Text style={styles.fieldLabel}>Quantidade de vagas</Text>
        <TextInput style={styles.input} placeholder="Ex.: 10" placeholderTextColor="#82909B" value={travelSlots} onChangeText={setTravelSlots} keyboardType="number-pad" />
        <View style={styles.notice}><Text style={styles.noticeText}>A oferta será criada como pendente. Ela só aparecerá na lista pública quando for ativada pelo fluxo administrativo autorizado. A integração de pagamento ainda não faz parte deste fluxo.</Text></View>
        <Pressable style={styles.primaryButton} disabled={travelSaving || !travelDestinations.length} onPress={publishTravelOffer}>
          <Text style={styles.primaryButtonText}>{travelSaving ? 'Enviando...' : 'Enviar oferta para análise'}</Text>
        </Pressable>
      </>
    );
  }

  function renderTravelDetail() {
    const offer = selectedTravelOffer;
    if (!offer) return renderTravelHome();
    const destination = travelDestinations.find(item => item.id === offer.destination_id);
    const place = destination ? [destination.city, destination.state, destination.country].filter(Boolean).join(' - ') : 'Destino';
    return (
      <>
        <Pressable onPress={() => setPage('group')}><Text style={styles.back}>← Voltar para Viagens</Text></Pressable>
        <View style={styles.detailBox}>
          <Text style={styles.detailIcon}>✈️</Text>
          <Text style={styles.pageTitle}>{offer.title}</Text>
          <Text style={styles.subtitle}>{place}</Text>
          <Text style={styles.productPrice}>R$ {Number(offer.price).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} por pessoa</Text>
        </View>
        <View style={styles.infoBox}>
          <Text style={styles.infoText}>Descrição: {offer.description || 'Sem descrição adicional.'}</Text>
          <Text style={styles.infoText}>Ida: {offer.departure_date || 'A combinar'}</Text>
          <Text style={styles.infoText}>Volta: {offer.return_date || 'A combinar'}</Text>
          <Text style={styles.infoText}>Vagas: {offer.available_slots}</Text>
        </View>
        <Text style={styles.fieldLabel}>Quantidade de pessoas</Text>
        <TextInput style={styles.input} value={travelQuantity} onChangeText={setTravelQuantity} keyboardType="number-pad" />
        <Pressable style={styles.primaryButton} disabled={travelSaving} onPress={() => bookTravelOffer(offer)}>
          <Text style={styles.primaryButtonText}>{travelSaving ? 'Processando...' : 'Solicitar reserva'}</Text>
        </Pressable>
        <Text style={styles.noticeText}>A solicitação começa como pendente. A confirmação depende do responsável pela oferta. Não há cobrança integrada nesta etapa.</Text>
      </>
    );
  }

  function renderMyTravelOffers() {
    return (
      <>
        {header('Minhas ofertas', 'Viagens que você publicou')}
        {myTravelOffers.length === 0 ? <Text style={styles.empty}>Você ainda não publicou ofertas de viagem.</Text> : myTravelOffers.map(offer => {
          const destination = travelDestinations.find(item => item.id === offer.destination_id);
          return <View key={offer.id} style={styles.infoBox}>
            <Text style={styles.groupName}>{offer.title}</Text>
            <Text style={styles.infoText}>Status: {offer.status}</Text>
            <Text style={styles.infoText}>Preço: R$ {Number(offer.price).toFixed(2).replace('.', ',')}</Text>
            <Text style={styles.infoText}>Vagas disponíveis: {offer.available_slots}</Text>
            <Text style={styles.infoText}>Destino: {destination?.name || 'Destino cadastrado'}</Text>
          </View>;
        })}
        <Pressable style={styles.secondaryButton} onPress={() => setPage('group')}><Text style={styles.secondaryButtonText}>Voltar para Viagens</Text></Pressable>
      </>
    );
  }

  function renderMyTravelBookings() {
    return (
      <>
        {header('Minhas reservas', 'Solicitações que você fez')}
        {myTravelBookings.length === 0 ? <Text style={styles.empty}>Você ainda não fez reservas de viagem.</Text> : myTravelBookings.map(booking => (
          <View key={booking.id} style={styles.infoBox}>
            <Text style={styles.groupName}>{booking.travel_offers?.title || 'Viagem'}</Text>
            <Text style={styles.infoText}>Status: {booking.status}</Text>
            <Text style={styles.infoText}>Pessoas: {booking.quantity}</Text>
            <Text style={styles.infoText}>Total: R$ {Number(booking.total).toFixed(2).replace('.', ',')}</Text>
            {booking.status === 'pending' ? <Pressable style={styles.secondaryButton} onPress={() => changeTravelBookingStatus(booking, 'cancelled')}><Text style={styles.secondaryButtonText}>Cancelar reserva</Text></Pressable> : null}
          </View>
        ))}
        <Pressable style={styles.secondaryButton} onPress={() => setPage('group')}><Text style={styles.secondaryButtonText}>Voltar para Viagens</Text></Pressable>
      </>
    );
  }

  function renderTravelOwnerBookings() {
    return (
      <>
        {header('Reservas recebidas', 'Solicitações feitas nas suas ofertas')}
        {travelOwnerBookings.length === 0 ? <Text style={styles.empty}>Você ainda não recebeu reservas.</Text> : travelOwnerBookings.map(booking => (
          <View key={booking.id} style={styles.infoBox}>
            <Text style={styles.groupName}>{booking.offer_title}</Text>
            <Text style={styles.infoText}>Status: {booking.status}</Text>
            <Text style={styles.infoText}>Quantidade: {booking.quantity}</Text>
            <Text style={styles.infoText}>Total: R$ {Number(booking.total).toFixed(2).replace('.', ',')}</Text>
            {booking.status === 'pending' ? <View>
              <Pressable style={styles.primaryButton} onPress={() => changeTravelBookingStatus(booking, 'confirmed', true)}><Text style={styles.primaryButtonText}>Confirmar reserva</Text></Pressable>
              <Pressable style={styles.secondaryButton} onPress={() => changeTravelBookingStatus(booking, 'cancelled', true)}><Text style={styles.secondaryButtonText}>Cancelar reserva</Text></Pressable>
            </View> : null}
            {booking.status === 'confirmed' ? <Pressable style={styles.secondaryButton} onPress={() => changeTravelBookingStatus(booking, 'completed', true)}><Text style={styles.secondaryButtonText}>Marcar como concluída</Text></Pressable> : null}
          </View>
        ))}
        <Pressable style={styles.secondaryButton} onPress={() => setPage('group')}><Text style={styles.secondaryButtonText}>Voltar para Viagens</Text></Pressable>
      </>
    );
  }

  function renderAds() {
    return (
      <>
        {header('MUVORA ADS', 'Divulgue sua marca para mais pessoas')}

        <View style={styles.adsIntro}>
          <Text style={styles.adsIntroIcon}>📢</Text>
          <Text style={styles.adsIntroTitle}>Seu negócio em evidência.</Text>
          <Text style={styles.adsIntroText}>
            Crie campanhas com imagens ou vídeos e tenha seu anúncio
            em espaços patrocinados da MUVORA.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Como funciona?</Text>

        {[
          'Escolha o formato da sua divulgação.',
          'Defina o período da campanha.',
          'Envie sua imagem ou vídeo.',
          'Aguarde a análise e aprovação.',
          'A veiculação dependerá da confirmação real do pagamento e da aprovação.'
        ].map((item, index) => (
          <View style={styles.stepRow} key={item}>
            <Text style={styles.stepNumber}>{index + 1}</Text>
            <Text style={styles.stepText}>{item}</Text>
          </View>
        ))}

        <Text style={styles.sectionTitle}>Planos de divulgação</Text>

        {plans.map(plan => (
          <View style={styles.planCard} key={plan.name}>
            <View style={{ flex: 1 }}>
              <Text style={styles.planName}>{plan.name}</Text>
              <Text style={styles.planDescription}>{plan.description}</Text>
              <Text style={styles.planDays}>{plan.days} dias de divulgação</Text>
            </View>
            <Text style={styles.planPrice}>{plan.price}</Text>
          </View>
        ))}

        <Text style={styles.noticeText}>
          Valores ilustrativos para planejamento inicial. Os preços,
          condições e disponibilidade dos espaços ainda precisam ser definidos.
        </Text>

        <Pressable style={styles.primaryButton} onPress={() => setPage('createAd')}>
          <Text style={styles.primaryButtonText}>＋ Criar minha campanha</Text>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={() => setPage('myAds')}>
          <Text style={styles.secondaryButtonText}>Ver minhas campanhas</Text>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={() => setPage('subscriptions')}>
          <Text style={styles.secondaryButtonText}>🏪 Conhecer assinaturas para lojas</Text>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={() => setPage('paymentHistory')}>
          <Text style={styles.secondaryButtonText}>💳 Histórico MUVORA Pay</Text>
        </Pressable>
      </>
    );
  }

  function renderCreateAd() {
    return (
      <>
        {header('Criar campanha', 'Prepare sua divulgação')}

        <Text style={styles.fieldLabel}>Nome do anunciante</Text>
        <TextInput
          style={styles.input}
          placeholder="Nome da pessoa ou empresa"
          placeholderTextColor="#82909B"
          value={adAdvertiser}
          onChangeText={setAdAdvertiser}
        />

        <Text style={styles.fieldLabel}>Título da campanha</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: Promoção especial"
          placeholderTextColor="#82909B"
          value={adTitle}
          onChangeText={setAdTitle}
        />

        <Text style={styles.fieldLabel}>Descrição</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          placeholder="Conte o que deseja divulgar..."
          placeholderTextColor="#82909B"
          value={adDescription}
          onChangeText={setAdDescription}
          multiline
        />

        <Text style={styles.sectionTitle}>Formato do anúncio</Text>
        <View style={styles.chips}>
          {['Imagem', 'Vídeo'].map(format => (
            <Pressable
              key={format}
              style={[styles.chip, adFormat === format && styles.chipSelected]}
              onPress={() => changeAdFormat(format)}
            >
              <Text style={styles.chipText}>
                {format === 'Imagem' ? '🖼️ ' : '🎬 '}{format}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Arquivo da divulgação</Text>
        <Pressable
          style={styles.mediaPickerButton}
          onPress={pickAdMedia}
          disabled={isPickingMedia}
        >
          <Text style={styles.mediaPickerText}>
            {isPickingMedia
              ? 'Abrindo galeria...'
              : adFormat === 'Vídeo'
                ? '🎬 Escolher vídeo da galeria'
                : '🖼️ Escolher imagem da galeria'}
          </Text>
        </Pressable>

        {selectedMedia && (
          <View style={styles.mediaPreviewBox}>
            <Text style={styles.previewTitle}>Pré-visualização do anúncio</Text>

            {selectedMedia.type === 'video' ? (
              <AdVideoPreview uri={selectedMedia.uri} style={styles.mediaPreview} />
            ) : (
              <Image
                source={{ uri: selectedMedia.uri }}
                style={styles.mediaPreview}
                resizeMode="contain"
              />
            )}

            <Text style={styles.fileName}>Arquivo: {selectedMedia.fileName}</Text>

            <Pressable
              style={styles.removeMediaButton}
              onPress={() => setSelectedMedia(null)}
            >
              <Text style={styles.removeMediaText}>✕ Remover mídia</Text>
            </Pressable>
          </View>
        )}

        {!selectedMedia && (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>Ainda não foi selecionado nenhum arquivo.</Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>Escolha um plano</Text>

        {plans.map(plan => (
          <Pressable
            key={plan.name}
            style={[
              styles.planCard,
              adPlan === plan.name && styles.planSelected
            ]}
            onPress={() => setAdPlan(plan.name)}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.planName}>{plan.name}</Text>
              <Text style={styles.planDescription}>{plan.days} dias</Text>
            </View>
            <Text style={styles.planPrice}>{plan.price}</Text>
            <Text style={styles.planCheck}>{adPlan === plan.name ? '✓' : '○'}</Text>
          </Pressable>
        ))}

        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            Plano selecionado: {adPlan}. Você verá o resumo e a forma de pagamento
            na próxima tela. Nenhuma cobrança será realizada nesta versão.
          </Text>
        </View>

        <Pressable style={styles.primaryButton} onPress={openAdCheckout}>
          <Text style={styles.primaryButtonText}>Continuar para pagamento →</Text>
        </Pressable>
      </>
    );
  }

  function renderMyAds() {
    const myMarketplaceListings = products.filter(product => product.userId && authUser?.id && String(product.userId) === String(authUser.id));
    return (
      <>
        {header('Meus anúncios', 'Gerencie o que você colocou à venda')}
        <Text style={styles.sectionTitle}>Anúncios do Marketplace</Text>
        {myMarketplaceListings.length === 0 ? <Text style={styles.empty}>Você ainda não publicou anúncios nesta conta.</Text> : myMarketplaceListings.map(product => (
          <View style={styles.myAdCard} key={String(product.id)}>
            <View style={styles.myAdTop}>
              {product.images?.[0]?.uri ? <Image source={{ uri: product.images[0].uri }} style={styles.productCardImage} /> : <Text style={styles.adIconSmall}>{product.icon || '📦'}</Text>}
              <View style={{ flex: 1 }}>
                <Text style={styles.groupName}>{product.title}</Text>
                <Text style={styles.groupDescription}>{product.category} · {product.subcategory || 'Anúncio'}</Text>
                <Text style={styles.productPrice}>{typeof product.price === 'number' ? `R$ ${product.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : product.price}</Text>
              </View>
            </View>
            <Text style={styles.groupDescription}>{getPublicLocation(product)}</Text>
            <View style={styles.adminActions}>
              <Pressable style={styles.adminApprove} onPress={() => openProduct(product)}><Text style={styles.adminActionText}>VER ANÚNCIO</Text></Pressable>
              <Pressable style={styles.adminSuspend} onPress={() => startEditListing(product)}><Text style={styles.adminActionText}>✎ EDITAR</Text></Pressable>
              <Pressable style={styles.adminReject} onPress={() => deleteMarketplaceListing(product)}><Text style={styles.adminActionText}>EXCLUIR</Text></Pressable>
              <Pressable style={styles.promoteAdButton} onPress={() => startPromoteListing(product)}><Text style={styles.adminActionText}>✦ IMPULSIONAR</Text></Pressable>
            </View>
          </View>
        ))}
        <View style={{ height: 12 }} />
        <Text style={styles.sectionTitle}>Minhas campanhas ADS</Text>

        <Pressable style={styles.primaryButton} onPress={() => setPage('createAd')}>
          <Text style={styles.primaryButtonText}>＋ Nova campanha</Text>
        </Pressable>

        {ads.length === 0 ? (
          <Text style={styles.empty}>Você ainda não possui campanhas.</Text>
        ) : (
          ads.map(ad => (
            <View style={styles.myAdCard} key={ad.id}>
              <View style={styles.myAdTop}>
                <Text style={styles.adIconSmall}>{ad.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.groupName}>{ad.title}</Text>
                  <Text style={styles.groupDescription}>
                    {ad.advertiser} · {ad.format}
                  </Text>
                </View>
              </View>

              {renderAdMedia(ad, true)}

              <Text style={styles.myAdPlan}>Plano: {ad.plan || 'Demonstrativo'}</Text>
              <Text style={styles.myAdStatus}>Situação: {ad.status}</Text>

              {ad.duration ? (
                <Text style={styles.groupDescription}>
                  Duração: {ad.duration} dias · {ad.price}
                </Text>
              ) : null}
            </View>
          ))
        )}

        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            As campanhas exibidas aqui são exemplos e rascunhos locais.
            Ainda não representam campanhas aprovadas ou pagas.
          </Text>
        </View>
      </>
    );
  }

  function renderListingPromotion() {
    if (!promotionListing) {
      return <>{header('Impulsionar anúncio', 'Escolha um plano para destacar sua oferta')}<Text style={styles.empty}>Selecione um anúncio em Meus anúncios.</Text></>;
    }
    return (
      <>
        {header('Impulsionar anúncio', 'Dê mais visibilidade à sua oferta')}
        <View style={styles.myAdCard}>
          <Text style={styles.groupName}>{promotionListing.title}</Text>
          <Text style={styles.groupDescription}>Escolha por quanto tempo deseja destacar este anúncio.</Text>
        </View>
        {plans.map(plan => (
          <View style={styles.planCard} key={plan.name}>
            <View style={{ flex: 1 }}>
              <Text style={styles.planName}>{plan.name}</Text>
              <Text style={styles.planDescription}>{plan.description}</Text>
              <Text style={styles.planDays}>{plan.days} dias de destaque no Marketplace</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.planPrice}>{plan.price}</Text>
              <Pressable style={styles.promoteAdButton} onPress={() => openListingPromotionCheckout(promotionListing, plan)}>
                <Text style={styles.adminActionText}>ESCOLHER</Text>
              </Pressable>
            </View>
          </View>
        ))}
        <View style={styles.notice}>
          <Text style={styles.noticeText}>O anúncio só será destacado após a confirmação do pagamento. Nesta versão, o checkout ainda não está conectado ao Mercado Pago.</Text>
        </View>
        <Pressable style={styles.secondaryButton} onPress={() => setPage('myAds')}>
          <Text style={styles.secondaryButtonText}>Voltar aos meus anúncios</Text>
        </Pressable>
      </>
    );
  }

  function renderSubscriptions() {
    return (
      <>
        {header('Assinaturas MUVORA', 'Planos para lojas e empresas')}

        <View style={styles.adsIntro}>
          <Text style={styles.adsIntroIcon}>🏪</Text>
          <Text style={styles.adsIntroTitle}>Sua empresa na MUVORA</Text>
          <Text style={styles.adsIntroText}>
            Planos mensais planejados para negócios que desejam apresentar
            seus produtos, serviços e marca dentro da plataforma.
          </Text>
        </View>

        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            ATENÇÃO: os preços e benefícios abaixo são ilustrativos.
            Ainda não são ofertas comerciais definitivas e não geram
            uma assinatura real.
          </Text>
        </View>

        {subscriptionPlans.map(plan => (
          <View style={styles.subscriptionCard} key={plan.id}>
            <Text style={styles.subscriptionAudience}>{plan.audience}</Text>
            <Text style={styles.subscriptionName}>{plan.name}</Text>

            <View style={styles.subscriptionPriceRow}>
              <Text style={styles.subscriptionPrice}>{plan.price}</Text>
              <Text style={styles.subscriptionPeriod}>/ mês</Text>
            </View>

            {plan.features.map(feature => (
              <Text style={styles.subscriptionFeature} key={feature}>
                ✓ {feature}
              </Text>
            ))}

            <Pressable
              style={styles.primaryButton}
              onPress={() => openSubscriptionCheckout(plan)}
            >
              <Text style={styles.primaryButtonText}>Selecionar plano</Text>
            </Pressable>
          </View>
        ))}

        <Pressable style={styles.secondaryButton} onPress={() => setPage('paymentHistory')}>
          <Text style={styles.secondaryButtonText}>Ver histórico de pedidos</Text>
        </Pressable>
      </>
    );
  }

  function renderCheckout() {
    if (!selectedBillingItem) {
      return (
        <>
          {header('Checkout MUVORA Pay', 'Resumo do pedido')}
          <Text style={styles.empty}>Nenhum plano foi selecionado.</Text>
          <Pressable style={styles.primaryButton} onPress={() => setPage('ads')}>
            <Text style={styles.primaryButtonText}>Voltar aos planos</Text>
          </Pressable>
        </>
      );
    }

    return (
      <>
        {header('MUVORA Pay', 'Revise seu pedido')}

        <View style={styles.checkoutCard}>
          <Text style={styles.checkoutEyebrow}>RESUMO DO PEDIDO</Text>
          <Text style={styles.checkoutName}>{selectedBillingItem.name}</Text>
          <Text style={styles.checkoutDescription}>{selectedBillingItem.type}</Text>
          <Text style={styles.checkoutDescription}>{selectedBillingItem.description}</Text>

          {!!selectedBillingItem.advertiser && (
            <Text style={styles.checkoutDescription}>
              Anunciante: {selectedBillingItem.advertiser}
            </Text>
          )}

          <View style={styles.checkoutDivider} />
          <Text style={styles.checkoutTotalLabel}>{selectedBillingItem.type === 'Impulsionamento de anúncio' ? 'Valor do impulsionamento' : 'Valor demonstrativo'}</Text>
          <Text style={styles.checkoutTotal}>{selectedBillingItem.price}</Text>
        </View>

        <Text style={styles.sectionTitle}>Forma de pagamento</Text>
        <Text style={styles.subtitle}>
          Escolha uma opção para visualizar o fluxo demonstrativo.
        </Text>

        {['Pix', 'Cartão de crédito'].map(method => (
          <Pressable
            key={method}
            style={[
              styles.paymentMethodCard,
              paymentMethod === method && styles.paymentMethodSelected
            ]}
            onPress={() => setPaymentMethod(method)}
          >
            <Text style={styles.paymentMethodIcon}>
              {method === 'Pix' ? '⚡' : '💳'}
            </Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.groupName}>{method}</Text>
              <Text style={styles.groupDescription}>
                Opção prevista para integração futura
              </Text>
            </View>
            <Text style={styles.planCheck}>
              {paymentMethod === method ? '✓' : '○'}
            </Text>
          </Pressable>
        ))}

        <View style={styles.paymentWarning}>
          <Text style={styles.paymentWarningTitle}>⚠️ Pagamento ainda não conectado</Text>
          <Text style={styles.noticeText}>
            Esta tela ainda é demonstrativa. Não será gerado código Pix, não serão solicitados dados de cartão e nenhuma cobrança será enviada ao Mercado Pago. O pedido ficará pendente; o anúncio só aparecerá nos destaques após a integração do pagamento e sua confirmação.
          </Text>
        </View>

        <Pressable style={styles.primaryButton} onPress={registerDemoOrder}>
          <Text style={styles.primaryButtonText}>{selectedBillingItem.type === 'Impulsionamento de anúncio' ? 'Registrar pedido de impulsionamento' : 'Registrar pedido demonstrativo'}</Text>
        </Pressable>

        <Pressable
          style={styles.secondaryButton}
          onPress={() => setPage(
            selectedBillingItem.type === 'Assinatura MUVORA'
              ? 'subscriptions'
              : selectedBillingItem.type === 'Impulsionamento de anúncio' ? 'myAds' : 'createAd'
          )}
        >
          <Text style={styles.secondaryButtonText}>Voltar e alterar o pedido</Text>
        </Pressable>
      </>
    );
  }

  function renderPaymentHistory() {
    return (
      <>
        {header('Histórico MUVORA Pay', 'Seus pedidos demonstrativos')}

        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            Os pedidos desta lista são registros locais deste aparelho.
            Não representam pagamentos recebidos ou transações confirmadas.
          </Text>
        </View>

        <View style={styles.adminGrid}>
          <View style={styles.adminStat}>
            <Text style={styles.adminNumber}>{purchases.length}</Text>
            <Text style={styles.adminLabel}>Pedidos registrados</Text>
          </View>
          <View style={styles.adminStat}>
            <Text style={styles.adminNumber}>R$ 0,00</Text>
            <Text style={styles.adminLabel}>Pagamentos reais</Text>
          </View>
        </View>

        {purchases.length === 0 ? (
          <View style={styles.emptyCategory}>
            <Text style={styles.emptyCategoryIcon}>🧾</Text>
            <Text style={styles.emptyCategoryTitle}>Nenhum pedido registrado</Text>
            <Text style={styles.emptyCategoryText}>
              Quando você testar um plano ou campanha pelo checkout,
              o pedido demonstrativo aparecerá aqui.
            </Text>
          </View>
        ) : (
          purchases.map(order => (
            <View style={styles.orderCard} key={order.id}>
              <View style={styles.orderTop}>
                <Text style={styles.orderIcon}>🧾</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.groupName}>{order.item}</Text>
                  <Text style={styles.groupDescription}>{order.type}</Text>
                </View>
              </View>

              <Text style={styles.orderPrice}>{order.price}</Text>
              <Text style={styles.orderInfo}>Pedido: {order.id}</Text>
              <Text style={styles.orderInfo}>Forma escolhida: {order.method}</Text>
              <Text style={styles.orderInfo}>Data: {order.date}</Text>
              <Text style={styles.orderStatus}>{order.status}</Text>
            </View>
          ))
        )}

        <Pressable style={styles.secondaryButton} onPress={() => setPage('subscriptions')}>
          <Text style={styles.secondaryButtonText}>Conhecer assinaturas</Text>
        </Pressable>
      </>
    );
  }

  function renderAdmin() {
    const totalAds = ads.length;
    const pendingAds = ads.filter(ad =>
      ad.status === 'Demonstrativo' ||
      ad.status === 'Rascunho demonstrativo' ||
      ad.status === 'Pendente' ||
      ad.status === 'Aguardando pagamento e integração'
    ).length;
    const approvedAds = ads.filter(ad => ad.status === 'Aprovado (local)').length;
    const rejectedAds = ads.filter(ad =>
      ad.status === 'Reprovado (local)' ||
      ad.status === 'Suspenso (local)'
    ).length;

    return (
      <>
        {header('Painel Administrativo', 'Central de controle MUVORA')}

        <View style={styles.adminWarning}>
          <Text style={styles.adminWarningTitle}>⚠️ Modo administrativo temporário</Text>
          <Text style={styles.noticeText}>
            Painel sem login. As alterações são locais e não são gravadas
            no Supabase. Não use esta versão para administrar dados reais.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Visão geral</Text>

        <View style={styles.adminGrid}>
          <View style={styles.adminStat}>
            <Text style={styles.adminNumber}>{totalAds}</Text>
            <Text style={styles.adminLabel}>Campanhas</Text>
          </View>
          <View style={styles.adminStat}>
            <Text style={styles.adminNumber}>{pendingAds}</Text>
            <Text style={styles.adminLabel}>Pendentes</Text>
          </View>
          <View style={styles.adminStat}>
            <Text style={styles.adminNumber}>{approvedAds}</Text>
            <Text style={styles.adminLabel}>Aprovadas localmente</Text>
          </View>
          <View style={styles.adminStat}>
            <Text style={styles.adminNumber}>{rejectedAds}</Text>
            <Text style={styles.adminLabel}>Reprovadas/suspensas</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>MUVORA Pay — demonstração</Text>

        <View style={styles.adminGrid}>
          <View style={styles.adminStat}>
            <Text style={styles.adminNumber}>{purchases.length}</Text>
            <Text style={styles.adminLabel}>Pedidos demonstrativos</Text>
          </View>
          <View style={styles.adminStat}>
            <Text style={styles.adminNumber}>R$ 0,00</Text>
            <Text style={styles.adminLabel}>Receita real recebida</Text>
          </View>
        </View>

        <Text style={styles.noticeText}>
          Receita real: R$ 0,00. Integração de pagamento pendente.
          Os pedidos registrados nesta versão não são cobranças.
        </Text>

        <Pressable style={styles.primaryButton} onPress={() => setPage('paymentHistory')}>
          <Text style={styles.primaryButtonText}>Ver pedidos MUVORA Pay</Text>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={() => setPage('subscriptions')}>
          <Text style={styles.secondaryButtonText}>Gerenciar planos de assinatura</Text>
        </Pressable>

        <Text style={styles.sectionTitle}>Gerenciamento da plataforma</Text>

        {[
          { icon: '🛍️', title: 'Marketplace', description: `${products.length} anúncios cadastrados localmente` },
          { icon: '🏠', title: 'Imóveis', description: `${products.filter(p => p.category === 'Imóveis').length} imóveis cadastrados localmente` },
          { icon: '📢', title: 'MUVORA ADS', description: `${ads.length} campanhas cadastradas localmente` },
          { icon: '🏪', title: 'Lojas e empresas', description: 'Gerenciamento em desenvolvimento' },
          { icon: '👥', title: 'Usuários', description: 'Cadastro em desenvolvimento' },
          { icon: '💰', title: 'Pagamentos', description: 'Gateway ainda não integrado' },
          { icon: '📊', title: 'Relatórios', description: 'Estatísticas reais ainda não conectadas' }
        ].map(item => (
          <View style={styles.adminMenuCard} key={item.title}>
            <Text style={styles.adminMenuIcon}>{item.icon}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.groupName}>{item.title}</Text>
              <Text style={styles.groupDescription}>{item.description}</Text>
            </View>
          </View>
        ))}

        <Text style={styles.sectionTitle}>Gerenciar campanhas MUVORA ADS</Text>

        {ads.map(ad => (
          <View style={styles.adminAdCard} key={ad.id}>
            <View style={styles.myAdTop}>
              <Text style={styles.adIconSmall}>{ad.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.groupName}>{ad.title}</Text>
                <Text style={styles.groupDescription}>
                  {ad.advertiser} · {ad.format}
                </Text>
              </View>
            </View>

            {renderAdMedia(ad, true)}

            <Text style={styles.myAdPlan}>Plano: {ad.plan || 'Não informado'}</Text>
            <Text style={styles.myAdStatus}>Situação: {ad.status}</Text>

            <View style={styles.adminActions}>
              <Pressable
                style={styles.adminApprove}
                onPress={() => updateAdStatus(ad.id, 'Aprovado (local)')}
              >
                <Text style={styles.adminActionText}>Aprovar localmente</Text>
              </Pressable>
              <Pressable
                style={styles.adminReject}
                onPress={() => updateAdStatus(ad.id, 'Reprovado (local)')}
              >
                <Text style={styles.adminActionText}>Reprovar</Text>
              </Pressable>
              <Pressable
                style={styles.adminSuspend}
                onPress={() => updateAdStatus(ad.id, 'Suspenso (local)')}
              >
                <Text style={styles.adminActionText}>Suspender</Text>
              </Pressable>
            </View>
          </View>
        ))}

        <Pressable style={styles.secondaryButton} onPress={goHome}>
          <Text style={styles.secondaryButtonText}>Voltar para a MUVORA</Text>
        </Pressable>
      </>
    );
  }

  function renderFavorites() {
    const saved = products.filter(p => favorites.includes(p.id));

    return (
      <>
        {header('Meus favoritos', 'Anúncios que você salvou')}
        {saved.length === 0
          ? <Text style={styles.empty}>Você ainda não salvou anúncios.</Text>
          : saved.map(productCard)}
      </>
    );
  }

  async function pickProfilePhoto() {
    if (!authUser?.id) {
      Alert.alert('Entre na sua conta', 'Faça login para adicionar uma foto de perfil.');
      return;
    }
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permissão necessária', 'Permita o acesso à galeria para escolher sua foto.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1],
        quality: 0.85, base64: true
      });
      if (result.canceled || !result.assets?.[0]) return;
      const photo = result.assets[0];
      if (!photo.base64) throw new Error('Não foi possível ler a foto. Escolha outra imagem.');
      setProfilePhotoUploading(true);
      const mimeType = String(photo.mimeType || 'image/jpeg').toLowerCase();
      const extension = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
      const imageBytes = base64ToUint8Array(photo.base64);
      const filePath = `${authUser.id}/avatar-${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from('muvora-profile-photos')
        .upload(filePath, imageBytes.buffer, { contentType: mimeType, upsert: true });
      if (uploadError) throw uploadError;
      const { data: publicData } = supabase.storage
        .from('muvora-profile-photos').getPublicUrl(filePath);
      const avatarUrl = `${publicData.publicUrl}?v=${Date.now()}`;
      const { error: saveError } = await supabase.from('profiles').upsert({
        id: authUser.id, full_name: profileData.full_name || '',
        phone: profileData.phone || '', avatar_url: avatarUrl
      }, { onConflict: 'id' });
      if (saveError) throw saveError;
      setProfileData(old => ({ ...old, avatar_url: avatarUrl }));
      Alert.alert('Foto atualizada', 'Sua foto de perfil foi salva.');
    } catch (error) {
      Alert.alert('Não foi possível atualizar a foto', error?.message || 'Tente novamente.');
    } finally {
      setProfilePhotoUploading(false);
    }
  }

  async function saveProfile() {
    if (!authUser?.id) return;
    if (!profileData.full_name.trim()) {
      Alert.alert('Nome obrigatório', 'Informe seu nome para salvar o perfil.');
      return;
    }
    try {
      setProfileSaving(true);
      const updates = {
        id: authUser.id,
        full_name: profileData.full_name.trim(),
        phone: profileData.phone.trim(),
        avatar_url: profileData.avatar_url || ''
      };
      const { error } = await supabase.from('profiles')
        .upsert(updates, { onConflict: 'id' });
      if (error) throw error;
      const { error: authError } = await supabase.auth.updateUser({
        data: { full_name: updates.full_name }
      });
      if (authError) console.log('Nome salvo no perfil; metadados não atualizados:', authError.message);
      Alert.alert('Perfil atualizado', 'Seus dados foram salvos com sucesso.');
      setPage('home');
      setActiveTab('Perfil');
    } catch (error) {
      Alert.alert('Erro ao salvar', error?.message || 'Não foi possível salvar seus dados.');
    } finally {
      setProfileSaving(false);
    }
  }

  function renderEditProfile() {
    return (
      <>
        {header('Meus dados', 'Gerencie suas informações pessoais')}
        <View style={styles.profileBox}>
          <Pressable onPress={pickProfilePhoto} disabled={profilePhotoUploading} style={styles.avatarPicker}>
            {profileData.avatar_url
              ? <Image source={{ uri: profileData.avatar_url }} style={styles.avatarImage} />
              : <Text style={styles.profileAvatar}>👤</Text>}
            <Text style={styles.avatarPickerText}>{profilePhotoUploading ? 'Enviando foto...' : '📷 Alterar foto'}</Text>
          </Pressable>
          <Text style={styles.groupName}>{profileData.full_name || 'Seu perfil MUVORA'}</Text>
          <Text style={styles.subtitle}>{authUser?.email || ''}</Text>
        </View>
        <Text style={styles.fieldLabel}>Nome completo</Text>
        <TextInput style={styles.input} value={profileData.full_name}
          onChangeText={value => setProfileData(old => ({ ...old, full_name: value }))}
          placeholder="Seu nome completo" placeholderTextColor={C.muted} />
        <Text style={styles.fieldLabel}>Telefone / WhatsApp</Text>
        <TextInput style={styles.input} value={profileData.phone}
          onChangeText={value => setProfileData(old => ({ ...old, phone: value }))}
          placeholder="(00) 00000-0000" placeholderTextColor={C.muted}
          keyboardType="phone-pad" />
        <Text style={styles.fieldLabel}>E-mail da conta</Text>
        <TextInput style={[styles.input, { opacity: 0.7 }]} value={authUser?.email || ''}
          editable={false} placeholderTextColor={C.muted} />
        <Pressable style={styles.primaryButton} onPress={saveProfile} disabled={profileSaving}>
          <Text style={styles.primaryButtonText}>{profileSaving ? 'Salvando...' : 'Salvar alterações'}</Text>
        </Pressable>
      </>
    );
  }

  function renderProfile() {
    return (
      <>
        {header('Minha conta', 'Seu espaço na MUVORA')}

        <View style={styles.profileBox}>
          <Pressable onPress={pickProfilePhoto} disabled={profilePhotoUploading} style={styles.avatarPicker}>
            {profileData.avatar_url
              ? <Image source={{ uri: profileData.avatar_url }} style={styles.avatarImage} />
              : <Text style={styles.profileAvatar}>👤</Text>}
            <Text style={styles.avatarPickerText}>{profilePhotoUploading ? 'Enviando foto...' : '📷 Adicionar foto'}</Text>
          </Pressable>
          <Text style={styles.groupName}>{profileData.full_name || authUser?.user_metadata?.full_name || 'Bem-vindo à MUVORA'}</Text>
          <Text style={styles.subtitle}>{authUser?.email || 'Conta MUVORA'}</Text>
          <Pressable onPress={() => setPage('editProfile')} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>Editar meu perfil</Text>
          </Pressable>
        </View>

        {[
          { name: 'Meus dados', page: 'editProfile' },
          { name: 'Meus anúncios', page: 'myAds' },
          { name: 'Minhas compras', page: 'paymentHistory' },
          { name: 'MUVORA Pay', page: 'paymentHistory' },
          { name: 'Assinaturas para lojas', page: 'subscriptions' },
          { name: 'Minhas campanhas ADS', page: 'myAds' },
          { name: 'Mensagens', page: null },
          { name: 'Endereços', page: null },
          { name: 'Configurações', page: 'editProfile' },
          { name: 'Ajuda e suporte', page: null }
        ].map(item => (
          <Pressable
            key={item.name}
            style={styles.groupCard}
            onPress={() => {
              if (item.page) setPage(item.page);
              else Alert.alert(item.name, 'Esta página será implementada na próxima etapa.');
            }}
          >
            <Text style={styles.groupName}>{item.name}</Text>
            <Text style={styles.arrow}>›</Text>
          </Pressable>
        ))}

        <Pressable style={styles.secondaryButton} onPress={() => setPage('ads')}>
          <Text style={styles.secondaryButtonText}>📢 Anunciar no MUVORA ADS</Text>
        </Pressable>
        
<Pressable
  onPress={handleLogout}
  style={{
    backgroundColor: '#7D2630',
    padding: 17,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 20
  }}
>
  <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' }}>
    Sair da conta
  </Text>
</Pressable>

      </>
    );
  }

  function renderContent() {
    if (page === 'admin') return renderAdmin();
    if (page === 'group') return renderGroup();
    if (page === 'groupCategory') return renderModuleCategory();
    if (page === 'product') return renderProduct();
    if (page === 'publish') return renderPublish();
    if (page === 'ads') return renderAds();
    if (page === 'createAd') return renderCreateAd();
    if (page === 'myAds') return renderMyAds();
    if (page === 'promoteListing') return renderListingPromotion();
    if (page === 'subscriptions') return renderSubscriptions();
    if (page === 'checkout') return renderCheckout();
    if (page === 'paymentHistory') return renderPaymentHistory();
    if (page === 'editProfile') return renderEditProfile();
    if (page === 'premiumListings') return renderPremiumListings();
        if (page === 'travelPublish') return renderTravelPublish();
    if (page === 'travelDetail') return renderTravelDetail();
    if (page === 'myTravelOffers') return renderMyTravelOffers();
    if (page === 'myTravelBookings') return renderMyTravelBookings();
    if (page === 'travelOwnerBookings') return renderTravelOwnerBookings();

    if (activeTab === 'Favoritos') return renderFavorites();
    if (activeTab === 'Perfil') return renderProfile();
    if (activeTab === 'Buscar') return renderMarketplace();

    return renderHome();
  }

  // TELA DE CARREGAMENTO
  if (authLoading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center', alignItems: 'center' }}>
        <StatusBar barStyle="light-content" />
        <Text style={{ color: C.green, fontSize: 24, fontWeight: 'bold' }}>
          MUVORA
        </Text>
        <Text style={{ color: C.white, marginTop: 12 }}>
          Carregando sua conta...
        </Text>
      </SafeAreaView>
    );
  }

  // BLOQUEAR APLICATIVO SEM LOGIN
  if (!authUser) {
  console.log('USUÁRIO AUTENTICADO:', authUser);
console.log('CARREGAMENTO:', authLoading);
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <StatusBar barStyle="light-content" />
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 25 }}>
          <View style={{ alignItems: 'center', marginBottom: 35 }}>
            <Text style={{ color: C.green, fontSize: 38, fontWeight: 'bold' }}>
              MUVORA
            </Text>
            <Text style={{ color: C.white, fontSize: 16, marginTop: 8 }}>
              Tudo se encontra aqui.
            </Text>
          </View>

          <Text style={{ color: C.white, fontSize: 25, fontWeight: 'bold', marginBottom: 8 }}>
            {authMode === 'register' ? 'Criar minha conta' : 'Bem-vindo de volta!'}
          </Text>

          <Text style={{ color: '#AAB7C0', marginBottom: 22 }}>
            {authMode === 'register' ? 'Cadastre-se para começar.' : 'Entre para acessar a MUVORA.'}
          </Text>

          {authMode === 'register' && (
            <TextInput
              placeholder="Seu nome completo"
              placeholderTextColor="#89969F"
              value={authName}
              onChangeText={setAuthName}
              style={{ backgroundColor: C.card, color: C.white, padding: 16, borderRadius: 12, marginBottom: 12 }}
            />
          )}

          <TextInput
            placeholder="Seu e-mail"
            placeholderTextColor="#89969F"
            value={authEmail}
            onChangeText={setAuthEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            style={{ backgroundColor: C.card, color: C.white, padding: 16, borderRadius: 12, marginBottom: 12 }}
          />

          <TextInput
            placeholder="Sua senha"
            placeholderTextColor="#89969F"
            value={authPassword}
            onChangeText={setAuthPassword}
            secureTextEntry
            style={{ backgroundColor: C.card, color: C.white, padding: 16, borderRadius: 12, marginBottom: 18 }}
          />

          <Pressable
            onPress={authMode === 'register' ? handleRegister : handleLogin}
            style={{ backgroundColor: C.green, padding: 17, borderRadius: 12, alignItems: 'center' }}
          >
            <Text style={{ color: '#101820', fontWeight: 'bold', fontSize: 16 }}>
              {authMode === 'register' ? 'CRIAR CONTA' : 'ENTRAR'}
            </Text>
          </Pressable>

          {authMode === 'login' && (
            <Pressable onPress={handlePasswordRecovery} style={{ padding: 16, alignItems: 'center' }}>
              <Text style={{ color: C.green }}>Esqueci minha senha</Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
            style={{ padding: 14, alignItems: 'center' }}
          >
            <Text style={{ color: C.white }}>
              {authMode === 'register' ? 'Já tenho conta. Fazer login' : 'Não tenho conta. Criar cadastro'}
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      <View style={styles.header}>
        <Pressable onPress={handleLogoPress}>
          <Text style={styles.logo}>
            MUVORA<Text style={{ color: C.green }}>.</Text>
          </Text>
          <Text style={styles.slogan}>Tudo se encontra aqui.</Text>
          <Text style={styles.connection}>{statusBanco}</Text>
        </Pressable>

        <Pressable
          style={styles.profileButton}
          onPress={() => {
            setPage('home');
            setActiveTab('Perfil');
          }}
        >
          <Text style={{ fontSize: 20 }}>👤</Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {renderContent()}
      </ScrollView>

      <View style={styles.bottomNav}>
        {[
          { name: 'Início', icon: '⌂' },
          { name: 'Buscar', icon: '⌕' },
          { name: 'Favoritos', icon: '♡' },
          { name: 'Perfil', icon: '○' }
        ].map(tab => (
          <Pressable
            key={tab.name}
            style={styles.navItem}
            onPress={() => {
              setPage('home');
              setSelectedGroup(null);
              setSelectedProduct(null);
              setSelectedModuleCategory('');
              setActiveTab(tab.name);

              if (tab.name === 'Buscar') {
                setSearch('');
                setSelectedFilter('Todas');
              }
            }}
          >
            <Text style={[
              styles.navIcon,
              activeTab === tab.name && styles.navActive
            ]}>
              {tab.icon}
            </Text>
            <Text style={[
              styles.navLabel,
              activeTab === tab.name && styles.navActive
            ]}>
              {tab.name}
            </Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },

  header: {
    backgroundColor: C.bg, paddingHorizontal: 22,
    paddingTop: 12, paddingBottom: 15,
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center'
  },

  logo: {
    color: C.white, fontSize: 27,
    fontWeight: '900', letterSpacing: 2
  },

  slogan: { color: C.muted, fontSize: 11, marginTop: 2 },
  connection: { color: C.green, fontSize: 10, marginTop: 5 },

  profileButton: {
    width: 43, height: 43, borderRadius: 15,
    backgroundColor: '#24333E',
    alignItems: 'center', justifyContent: 'center'
  },

  content: { paddingHorizontal: 20, paddingBottom: 35 },

  welcome: { marginTop: 20, marginBottom: 20 },
  eyebrow: {
    color: C.green, fontSize: 10,
    fontWeight: '800', letterSpacing: 1
  },
  welcomeTitle: {
    color: C.white, fontSize: 29,
    fontWeight: '900', marginTop: 12
  },

  search: {
    backgroundColor: C.white, borderRadius: 14,
    padding: 16, color: C.bg, marginBottom: 22,
    fontSize: 14
  },

  banner: {
    backgroundColor: C.darkGreen, padding: 20,
    borderRadius: 19, marginBottom: 27
  },
  bannerEyebrow: { color: '#73E2D3', fontWeight: '800', fontSize: 10 },
  bannerTitle: {
    color: C.white, fontSize: 23,
    fontWeight: '900', marginTop: 9
  },
  bannerText: {
    color: '#C1E2DC', fontSize: 12,
    marginTop: 8, lineHeight: 18
  },

  sectionTitle: {
    color: C.white, fontSize: 19,
    fontWeight: '800', marginTop: 20, marginBottom: 9
  },
  subtitle: { color: C.muted, fontSize: 12, marginBottom: 13 },

  groupCard: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 15,
    padding: 15, flexDirection: 'row',
    alignItems: 'center', marginBottom: 10, gap: 12
  },
  groupIcon: { fontSize: 25, color: C.green },
  groupName: { color: C.white, fontSize: 14, fontWeight: '800' },
  groupDescription: { color: C.muted, fontSize: 11, marginTop: 4 },
  arrow: { color: C.green, fontSize: 23 },

  productCard: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 15,
    padding: 12, flexDirection: 'row',
    alignItems: 'center', marginBottom: 10, gap: 12
  },
  productIconBox: {
    width: 75, height: 75, borderRadius: 12,
    backgroundColor: '#263A45',
    alignItems: 'center', justifyContent: 'center'
  },
  productIcon: { fontSize: 32 },
  productCardImage: {
    width: 75, height: 75,
    borderRadius: 12, backgroundColor: '#263A45'
  },
  premiumTag: { color: C.gold, fontSize: 9, fontWeight: '900', letterSpacing: 0.6, marginBottom: 4 },
  productTitle: { color: C.white, fontSize: 14, fontWeight: '800' },
  productDescription: { color: C.muted, fontSize: 11, marginTop: 4 },
  productPrice: {
    color: C.green, fontSize: 15,
    fontWeight: '900', marginTop: 7
  },
  productLocation: { color: C.muted, fontSize: 10, marginTop: 5 },
  favorite: { color: C.green, fontSize: 25, padding: 5 },
  propertyMiniInfo: { color: C.muted, fontSize: 10, marginTop: 4 },

  pageHeader: { marginTop: 12, marginBottom: 15 },
  back: { color: C.green, fontSize: 13, marginBottom: 13 },
  pageTitle: { color: C.white, fontSize: 24, fontWeight: '900' },

  primaryButton: {
    backgroundColor: C.green,
    padding: 16,
    borderRadius: 13,
    alignItems: 'center',
    marginVertical: 12,
  },
  primaryButtonText: { color: C.bg, fontWeight: '900', fontSize: 14 },

  secondaryButton: {
    borderWidth: 1, borderColor: C.green,
    padding: 15, borderRadius: 13,
    alignItems: 'center', marginTop: 10
  },
  secondaryButtonText: { color: C.green, fontWeight: '800' },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 15 },
  chip: {
    backgroundColor: C.card, borderColor: C.border,
    borderWidth: 1, padding: 10, borderRadius: 20
  },
  chipSelected: { backgroundColor: C.darkGreen, borderColor: C.green },
  chipText: { color: C.white, fontSize: 11 },

  subcategoryChip: {
    flexDirection: 'row', alignItems: 'center',
    gap: 7, paddingHorizontal: 12,
    paddingVertical: 10, borderRadius: 13
  },
  subcategoryIcon: { fontSize: 19 },

  marketCategoryGrid: {
    flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'space-between', gap: 9, marginBottom: 10
  },
  marketCategory: {
    width: '48%', minHeight: 83,
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 14,
    padding: 12, justifyContent: 'center'
  },
  marketCategorySelected: {
    borderColor: C.green, backgroundColor: C.darkGreen
  },
  marketCategoryIcon: { fontSize: 23, marginBottom: 6 },
  marketCategoryText: { color: C.white, fontSize: 11, fontWeight: '800' },

  categorySelector: {
    flexDirection: 'row', flexWrap: 'wrap',
    gap: 8, marginTop: 7
  },
  categoryOption: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 12, padding: 10
  },
  categoryOptionSelected: {
    backgroundColor: C.darkGreen, borderColor: C.green
  },
  categoryOptionText: { color: C.white, fontSize: 11 },

  photoPicker: {
    backgroundColor: '#193B3A', borderWidth: 1,
    borderColor: C.green, borderStyle: 'dashed',
    borderRadius: 15, padding: 20,
    alignItems: 'center', marginBottom: 15
  },
  photoPickerIcon: { fontSize: 32, marginBottom: 8 },
  photoPickerText: {
    color: C.green, fontWeight: '900',
    fontSize: 13, marginBottom: 8
  },
  productImagePreview: {
    width: 105, height: 105,
    marginRight: 10, marginBottom: 12, position: 'relative'
  },
  productPreviewImage: {
    width: 105, height: 105,
    borderRadius: 12, backgroundColor: C.card
  },
  removePhoto: {
    position: 'absolute', top: 4, right: 4,
    width: 25, height: 25, borderRadius: 13,
    backgroundColor: '#8B3038',
    alignItems: 'center', justifyContent: 'center'
  },
  removePhotoText: {
    color: C.white, fontSize: 19,
    fontWeight: '900', lineHeight: 22
  },

  detailBox: {
    backgroundColor: C.card, borderRadius: 18,
    padding: 22, alignItems: 'center', marginBottom: 15
  },
  detailIcon: { fontSize: 75, marginBottom: 15 },
  productGallery: {
    width: '100%', alignSelf: 'stretch', marginBottom: 12
  },
  productGalleryScroll: {
    width: '100%', height: 178, flexGrow: 0
  },
  productGalleryContent: {
    alignItems: 'center', paddingHorizontal: 2
  },
  productDetailImage: {
    width: 220, height: 165,
    borderRadius: 12, marginRight: 10,
    backgroundColor: '#101820'
  },
  galleryHint: {
    color: C.muted, fontSize: 10,
    textAlign: 'center', marginTop: 7
  },
  editPhotoScroll: { flexGrow: 0, width: '100%' },
  editPhotoScrollContent: { paddingRight: 8 },
  infoBox: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 14,
    padding: 15, marginBottom: 15
  },
  infoText: { color: C.white, fontSize: 12, marginVertical: 5 },

  moduleCategoryBanner: {
    backgroundColor: C.darkGreen, borderRadius: 18,
    padding: 22, alignItems: 'center', marginBottom: 15
  },
  moduleCategoryIcon: { fontSize: 48, marginBottom: 12 },
  moduleCategoryTitle: {
    color: C.white, fontSize: 22,
    fontWeight: '900', textAlign: 'center'
  },
  moduleCategoryDescription: {
    color: '#C1E2DC', fontSize: 12,
    lineHeight: 19, textAlign: 'center', marginTop: 10
  },
  moduleCategoryName: {
    color: C.green, fontSize: 18,
    fontWeight: '900', marginTop: 7, marginBottom: 5
  },
  emptyCategory: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 16,
    padding: 22, alignItems: 'center', marginTop: 5
  },
  emptyCategoryIcon: { fontSize: 38, marginBottom: 12 },
  emptyCategoryTitle: {
    color: C.white, fontSize: 16,
    fontWeight: '900', textAlign: 'center'
  },
  emptyCategoryText: {
    color: C.muted, fontSize: 12,
    lineHeight: 19, textAlign: 'center', marginTop: 10
  },

  fieldLabel: {
    color: C.white, fontWeight: '700',
    fontSize: 12, marginTop: 13, marginBottom: 7
  },
  input: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, color: C.white,
    borderRadius: 12, padding: 14, fontSize: 13
  },
  multiline: { minHeight: 100, textAlignVertical: 'top' },

  notice: {
    backgroundColor: '#24333E',
    padding: 13, borderRadius: 12, marginTop: 15
  },
  noticeText: { color: C.muted, fontSize: 11, lineHeight: 17 },
  empty: { color: C.muted, textAlign: 'center', padding: 30 },

  profileBox: {
    alignItems: 'center', padding: 25,
    backgroundColor: C.card, borderRadius: 18, marginBottom: 18
  },
  profileAvatar: { fontSize: 45, marginBottom: 12 },
  avatarPicker: { alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  avatarImage: { width: 104, height: 104, borderRadius: 52, borderWidth: 3, borderColor: C.green },
  avatarPickerText: { color: C.green, fontSize: 13, fontWeight: 'bold', marginTop: 9 },

  bottomNav: {
    backgroundColor: '#17232C', borderTopWidth: 1,
    borderTopColor: C.border, height: 68,
    flexDirection: 'row', justifyContent: 'space-around',
    alignItems: 'center'
  },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  navIcon: { color: '#83939E', fontSize: 23 },
  navLabel: { color: '#83939E', fontSize: 9, marginTop: 3 },
  navActive: { color: C.green },

  adsHeading: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 10
  },
  seeAll: { color: C.green, fontSize: 12, fontWeight: '800' },
  adBanner: {
    borderRadius: 19, padding: 19,
    marginBottom: 15, overflow: 'hidden'
  },
  adTopRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center'
  },
  adLabel: {
    color: '#8DE9DC', fontSize: 10,
    fontWeight: '900', letterSpacing: 1
  },
  adFormat: { color: C.white, fontSize: 10, opacity: 0.8 },
  adIcon: { fontSize: 38, marginTop: 17 },
  adTitle: {
    color: C.white, fontSize: 21,
    fontWeight: '900', marginTop: 10
  },
  adDescription: {
    color: '#E0E9EC', fontSize: 12,
    lineHeight: 18, marginTop: 7
  },
  adAdvertiser: { color: '#C2D8D5', fontSize: 10, marginTop: 10 },
  adButton: {
    backgroundColor: C.green, padding: 12,
    borderRadius: 10, alignSelf: 'flex-start', marginTop: 15
  },
  adButtonText: { color: C.bg, fontSize: 12, fontWeight: '900' },
  adDots: {
    flexDirection: 'row', justifyContent: 'center',
    gap: 7, marginTop: 17
  },
  adDot: {
    width: 7, height: 7, borderRadius: 5,
    backgroundColor: '#78908C'
  },
  adDotActive: { width: 20, backgroundColor: C.green },
  adMedia: {
    width: '100%', height: 190,
    borderRadius: 12, marginTop: 15, backgroundColor: '#0B1218'
  },
  adMediaCompact: {
    width: '100%', height: 150,
    borderRadius: 10, marginTop: 12, backgroundColor: '#0B1218'
  },

  adsIntro: {
    backgroundColor: C.darkGreen, padding: 22,
    borderRadius: 18, alignItems: 'center', marginBottom: 15
  },
  adsIntroIcon: { fontSize: 45 },
  adsIntroTitle: {
    color: C.white, fontSize: 22,
    fontWeight: '900', marginTop: 12
  },
  adsIntroText: {
    color: '#C1E2DC', fontSize: 12,
    textAlign: 'center', lineHeight: 19, marginTop: 10
  },

  stepRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.card, borderRadius: 12,
    padding: 13, marginBottom: 8, gap: 12
  },
  stepNumber: {
    backgroundColor: C.darkGreen, color: C.green,
    width: 28, height: 28, borderRadius: 14,
    textAlign: 'center', textAlignVertical: 'center',
    fontWeight: '900'
  },
  stepText: { color: C.white, fontSize: 12, flex: 1 },

  planCard: {
    backgroundColor: C.card, borderColor: C.border,
    borderWidth: 1, borderRadius: 14, padding: 15,
    flexDirection: 'row', alignItems: 'center',
    marginBottom: 9, gap: 10
  },
  planSelected: { borderColor: C.green, backgroundColor: '#193B3A' },
  planName: { color: C.white, fontSize: 15, fontWeight: '900' },
  planDescription: { color: C.muted, fontSize: 11, marginTop: 4 },
  planDays: { color: C.green, fontSize: 11, marginTop: 5 },
  planPrice: { color: C.green, fontSize: 16, fontWeight: '900' },
  planCheck: { color: C.green, fontSize: 20 },

  mediaPickerButton: {
    backgroundColor: '#193B3A', borderWidth: 1,
    borderColor: C.green, borderRadius: 13,
    padding: 17, alignItems: 'center', marginTop: 8
  },
  mediaPickerText: { color: C.green, fontSize: 13, fontWeight: '900' },
  mediaPreviewBox: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.green, borderRadius: 15,
    padding: 12, marginTop: 15
  },
  previewTitle: {
    color: C.white, fontSize: 13,
    fontWeight: '900', marginBottom: 10
  },
  mediaPreview: {
    width: '100%', height: 220,
    borderRadius: 10, backgroundColor: '#0B1218'
  },
  fileName: { color: C.muted, fontSize: 10, marginTop: 10 },
  removeMediaButton: {
    backgroundColor: '#542C34', padding: 11,
    borderRadius: 9, alignItems: 'center', marginTop: 12
  },
  removeMediaText: { color: '#FFB7C0', fontWeight: '800', fontSize: 11 },

  myAdCard: {
    backgroundColor: C.card, borderColor: C.border,
    borderWidth: 1, borderRadius: 14,
    padding: 15, marginBottom: 10
  },
  myAdTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  adIconSmall: { fontSize: 30 },
  myAdPlan: { color: C.white, fontSize: 11, marginTop: 12 },
  myAdStatus: { color: C.gold, fontSize: 11, marginTop: 6 },

  adminWarning: {
    backgroundColor: '#493A28', borderRadius: 14,
    padding: 15, marginBottom: 15,
    borderWidth: 1, borderColor: C.gold
  },
  adminWarningTitle: {
    color: C.gold, fontSize: 14,
    fontWeight: '900', marginBottom: 8
  },
  adminGrid: {
    flexDirection: 'row', flexWrap: 'wrap',
    gap: 10, marginBottom: 15
  },
  adminStat: {
    width: '48%', flexGrow: 1,
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 14, padding: 16
  },
  adminNumber: { color: C.green, fontSize: 27, fontWeight: '900' },
  adminLabel: { color: C.muted, fontSize: 11, marginTop: 5 },
  adminMenuCard: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 14,
    padding: 15, flexDirection: 'row',
    alignItems: 'center', gap: 13, marginBottom: 9
  },
  adminMenuIcon: { fontSize: 27 },
  adminAdCard: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 15,
    padding: 15, marginBottom: 12
  },
  adminActions: {
    flexDirection: 'row', flexWrap: 'wrap',
    gap: 7, marginTop: 14
  },
  adminApprove: { backgroundColor: '#176B50', padding: 10, borderRadius: 9 },
  adminReject: { backgroundColor: '#8B3038', padding: 10, borderRadius: 9 },
  promoteAdButton: { backgroundColor: '#B88A32', padding: 10, borderRadius: 9 },
  adminSuspend: { backgroundColor: '#67532B', padding: 10, borderRadius: 9 },
  adminActionText: { color: C.white, fontSize: 10, fontWeight: '900' },

  subscriptionCard: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 17,
    padding: 18, marginBottom: 13
  },
  subscriptionAudience: { color: C.green, fontSize: 11, fontWeight: '800' },
  subscriptionName: {
    color: C.white, fontSize: 20,
    fontWeight: '900', marginTop: 7
  },
  subscriptionPriceRow: {
    flexDirection: 'row', alignItems: 'baseline', marginVertical: 12
  },
  subscriptionPrice: {
    color: C.green, fontSize: 26, fontWeight: '900'
  },
  subscriptionPeriod: { color: C.muted, fontSize: 12, marginLeft: 5 },
  subscriptionFeature: { color: C.white, fontSize: 12, marginVertical: 5 },

  checkoutCard: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.green, borderRadius: 17,
    padding: 18, marginBottom: 16
  },
  checkoutEyebrow: {
    color: C.green, fontSize: 10,
    fontWeight: '900', letterSpacing: 1
  },
  checkoutName: {
    color: C.white, fontSize: 21,
    fontWeight: '900', marginTop: 12
  },
  checkoutDescription: { color: C.muted, fontSize: 12, marginTop: 7 },
  checkoutDivider: { height: 1, backgroundColor: C.border, marginVertical: 15 },
  checkoutTotalLabel: { color: C.muted, fontSize: 11 },
  checkoutTotal: {
    color: C.green, fontSize: 27,
    fontWeight: '900', marginTop: 5
  },
  paymentMethodCard: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 14,
    padding: 15, flexDirection: 'row',
    alignItems: 'center', gap: 12, marginBottom: 10
  },
  paymentMethodSelected: {
    borderColor: C.green, backgroundColor: C.darkGreen
  },
  paymentMethodIcon: { fontSize: 27 },
  paymentWarning: {
    backgroundColor: '#493A28', borderWidth: 1,
    borderColor: C.gold, borderRadius: 14,
    padding: 15, marginTop: 12
  },
  paymentWarningTitle: {
    color: C.gold, fontWeight: '900',
    fontSize: 13, marginBottom: 8
  },

  orderCard: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 15,
    padding: 15, marginBottom: 12
  },
  orderTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  orderIcon: { fontSize: 28 },
  orderPrice: {
    color: C.green, fontSize: 20,
    fontWeight: '900', marginTop: 12
  },
  orderInfo: { color: C.muted, fontSize: 10, marginTop: 6 },
  orderStatus: {
    color: C.gold, fontSize: 11,
    fontWeight: '900', marginTop: 10
  },

  // Novos estilos da área de imóveis.
  propertyShortcut: {
    backgroundColor: C.darkGreen,
    borderWidth: 1,
    borderColor: C.green,
    borderRadius: 15,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 18
  },
  propertyShortcutIcon: { fontSize: 32 },
  propertyShortcutTitle: {
    color: C.white, fontSize: 14, fontWeight: '900'
  },
  propertyShortcutText: {
    color: '#C1E2DC', fontSize: 11,
    lineHeight: 16, marginTop: 5
  },
  propertyIntro: {
    backgroundColor: C.darkGreen,
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    marginBottom: 15
  },
  propertyIntroIcon: { fontSize: 42 },
  propertyIntroTitle: {
    color: C.white, fontSize: 19,
    fontWeight: '900', marginTop: 8
  },
  propertyIntroText: {
    color: '#C1E2DC', fontSize: 12,
    textAlign: 'center', lineHeight: 18, marginTop: 7
  },
  propertyPurposeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 15
  },
  propertyPurposeCard: {
    width: '31%',
    minHeight: 105,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 9
  },
  propertyPurposeIcon: { fontSize: 27, marginBottom: 8 },
  propertyPurposeText: {
    color: C.white, fontSize: 11,
    fontWeight: '800', textAlign: 'center'
  },
  propertyPurposeOption: {
    width: '31%',
    minHeight: 83,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8
  },
  propertyPurposeSelected: {
    borderColor: C.green,
    backgroundColor: C.darkGreen
  },
  propertyPurposeOptionIcon: { fontSize: 22, marginBottom: 5 },
  propertyPurposeOptionText: {
    color: C.white, fontSize: 11,
    fontWeight: '800'
  },
  propertyCheck: {
    color: C.green, fontWeight: '900',
    position: 'absolute', top: 5, right: 8
  },
  propertyTag: {
    backgroundColor: C.darkGreen,
    borderWidth: 1,
    borderColor: C.green,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 10
  },
  propertyTagText: {
    color: C.green, fontSize: 10, fontWeight: '900'
  },
  propertyDetailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 9,
    marginBottom: 15
  },
  propertyDetailItem: {
    width: '31%',
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 13,
    padding: 12,
    alignItems: 'center'
  },
  propertyDetailIcon: { fontSize: 22 },
  propertyDetailValue: {
    color: C.green, fontSize: 17,
    fontWeight: '900', marginTop: 5
  },
  propertyDetailLabel: {
    color: C.muted, fontSize: 10,
    textAlign: 'center', marginTop: 3
  }
});
, '').replace(/\\./g, '').replace(',', '.').trim());
    setPromotionListing(product);
    setSelectedBillingItem({ id: 'promotion-' + Date.now(), type: 'Impulsionamento de anúncio', name: 'Impulsionar: ' + product.title, description: 'Plano ' + plan.name + ' · ' + plan.days + ' dias de destaque', price: plan.price, plan: plan.name, duration: plan.days, listingId: product.id, amount });
    setPaymentMethod('Pix');
    setPage('checkout');
  }

  function openAdCheckout() {
    if (!adTitle.trim() || !adAdvertiser.trim()) {
      Alert.alert('Preencha os dados', 'Informe o título e o anunciante.');
      return;
    }

    if (!selectedMedia) {
      Alert.alert('Escolha uma mídia', `Selecione uma ${adFormat.toLowerCase()}.`);
      return;
    }

    const plan = plans.find(p => p.name === adPlan);
    if (!plan) return;

    setSelectedBillingItem({
      id: 'ad-' + Date.now(),
      type: 'Campanha MUVORA ADS',
      name: `Plano ${plan.name}`,
      description: `${plan.days} dias de divulgação`,
      price: plan.price,
      advertiser: adAdvertiser.trim(),
      title: adTitle.trim(),
      format: adFormat,
      media: selectedMedia,
      duration: plan.days,
      plan: plan.name
    });

    setPaymentMethod('Pix');
    setPage('checkout');
  }

  function registerDemoOrder() {
    if (!selectedBillingItem) {
      Alert.alert('Pedido não encontrado', 'Selecione um plano novamente.');
      return;
    }

    const order = {
      id: 'MUV-' + Date.now(),
      item: selectedBillingItem.name,
      type: selectedBillingItem.type,
      description: selectedBillingItem.description,
      price: selectedBillingItem.price,
      method: paymentMethod,
      status: 'Não pago — aguardando integração',
      date: new Date().toLocaleString('pt-BR'),
      advertiser: selectedBillingItem.advertiser || '',
      campaignTitle: selectedBillingItem.title || ''
    };

    setPurchases(old => [order, ...old]);
    setPaymentStatus('Não pago — aguardando integração');

    if (selectedBillingItem.type === 'Campanha MUVORA ADS') {
      const newAd = {
        id: 'local' + Date.now(),
        title: selectedBillingItem.title,
        description: adDescription.trim() || 'Conheça esta oferta na MUVORA.',
        advertiser: selectedBillingItem.advertiser,
        format: selectedBillingItem.format,
        icon: selectedBillingItem.format === 'Vídeo' ? '🎬' : '🖼️',
        plan: selectedBillingItem.plan,
        status: 'Aguardando pagamento e integração',
        color: '#16443F',
        duration: selectedBillingItem.duration,
        price: selectedBillingItem.price,
        mediaUri: selectedBillingItem.media?.uri,
        mediaType: selectedBillingItem.media?.type,
        fileName: selectedBillingItem.media?.fileName
      };

      setAds(old => [...old, newAd]);
      setCurrentAd(ads.length);

      setAdTitle('');
      setAdDescription('');
      setAdAdvertiser('');
      setAdFormat('Imagem');
      setAdPlan('Destaque');
      setSelectedMedia(null);
    }

    setSelectedBillingItem(null);

    Alert.alert(
      'Pedido demonstrativo registrado',
      'Este pedido não foi cobrado. O pagamento real ainda não está integrado.',
      [
        { text: 'Ver histórico', onPress: () => setPage('paymentHistory') },
        { text: 'Voltar ao início', onPress: goHome }
      ]
    );
  }

  function openSubscriptionCheckout(plan) {
    setSelectedBillingItem({
      id: 'subscription-' + Date.now(),
      type: 'Assinatura MUVORA',
      name: plan.name,
      description: `${plan.audience} · ${plan.period}`,
      price: plan.price,
      subscriptionId: plan.id
    });

    setPaymentMethod('Pix');
    setPage('checkout');
  }

  function updateAdStatus(id, status) {
    setAds(old =>
      old.map(ad => ad.id === id ? { ...ad, status } : ad)
    );

    Alert.alert(
      'Campanha atualizada',
      `Situação alterada para: ${status}.\n\nEsta mudança é apenas local.`
    );
  }

  function header(title, subtitle) {
    return (
      <View style={styles.pageHeader}>
        <Pressable onPress={() => {
          if (page === 'checkout') setPage('ads');
          else if (page === 'paymentHistory') setPage('profile');
          else if (page === 'editProfile') { setPage('home'); setActiveTab('Perfil'); }
          else goHome();
        }}>
          <Text style={styles.back}>← Voltar</Text>
        </Pressable>
        <Text style={styles.pageTitle}>{title}</Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
    );
  }

  function groupButton(group) {
    return (
      <Pressable
        key={group.id}
        style={styles.groupCard}
        onPress={() => openGroup(group)}
      >
        <Text style={styles.groupIcon}>{group.icon}</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.groupName}>{group.name}</Text>
          <Text style={styles.groupDescription}>{group.desc}</Text>
        </View>
        <Text style={styles.arrow}>›</Text>
      </Pressable>
    );
  }

  function renderAdMedia(ad, compact = false) {
    if (!ad.mediaUri) return null;
    const mediaStyle = compact ? styles.adMediaCompact : styles.adMedia;

    if (ad.mediaType === 'video' || ad.mediaType === 'Vídeo') {
      return <AdVideoPreview uri={ad.mediaUri} style={mediaStyle} />;
    }

    return (
      <Image
        source={{ uri: ad.mediaUri }}
        style={mediaStyle}
        resizeMode="cover"
      />
    );
  }

  function renderAdBanner() {
    if (!ads.length) return null;
    const ad = ads[currentAd % ads.length];

    return (
      <View style={[styles.adBanner, { backgroundColor: ad.color || C.darkGreen }]}>
        <View style={styles.adTopRow}>
          <Text style={styles.adLabel}>✦ PATROCINADO</Text>
          <Text style={styles.adFormat}>{ad.format}</Text>
        </View>

        {renderAdMedia(ad)}
        {!ad.mediaUri && <Text style={styles.adIcon}>{ad.icon}</Text>}

        <Text style={styles.adTitle}>{ad.title}</Text>
        <Text style={styles.adDescription}>{ad.description}</Text>
        <Text style={styles.adAdvertiser}>Anunciante: {ad.advertiser}</Text>

        <Pressable
          style={styles.adButton}
          onPress={() => Alert.alert(
            'Anúncio patrocinado',
            'Espaço demonstrativo. O destino e os cliques serão conectados posteriormente.'
          )}
        >
          <Text style={styles.adButtonText}>Saiba mais →</Text>
        </Pressable>

        <View style={styles.adDots}>
          {ads.map((item, index) => (
            <Pressable
              key={item.id}
              onPress={() => setCurrentAd(index)}
              style={[
                styles.adDot,
                currentAd % ads.length === index && styles.adDotActive
              ]}
            />
          ))}
        </View>
      </View>
    );
  }

  function productCard(product) {
    const hasImage = product.images && product.images.length > 0;
    const publicLocation = getPublicLocation(product);
    const isProperty = product.category === 'Imóveis';

    return (
      <Pressable
        key={product.id}
        style={styles.productCard}
        onPress={() => openProduct(product)}
      >
        {hasImage ? (
          <Image
            source={{ uri: product.images[0].uri }}
            style={styles.productCardImage}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.productIconBox}>
            <Text style={styles.productIcon}>{product.icon}</Text>
          </View>
        )}

        <View style={{ flex: 1 }}>
          {premiumListingIds.includes(String(product.id)) && (
            <Text style={styles.premiumTag}>✦ ANÚNCIO PREMIUM</Text>
          )}
          <Text style={styles.productTitle}>{product.title}</Text>
          <Text style={styles.productDescription}>
            {isProperty
              ? `${product.propertyPurpose || 'Imóvel'} · ${product.subcategory}`
              : `${product.category} · ${product.seller}`}
          </Text>
          <Text style={styles.productPrice}>
            {typeof product.price === 'number'
              ? product.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
              : product.price}
          </Text>
          {!!publicLocation && (
            <Text style={styles.productLocation}>📍 {publicLocation}</Text>
          )}
          {isProperty && (
            <Text style={styles.propertyMiniInfo}>
              🏠 {product.bedrooms || '—'} quartos · {product.area || '—'} m²
            </Text>
          )}
        </View>

        <Pressable onPress={() => toggleFavorite(product.id)} hitSlop={10}>
          <Text style={styles.favorite}>
            {favorites.includes(product.id) ? '♥' : '♡'}
          </Text>
        </Pressable>
      </Pressable>
    );
  }

  function renderHome() {
    const visibleGroups = groups.filter(g =>
      (g.name + g.desc).toLowerCase().includes(search.toLowerCase())
    );

    return (
      <>
        <View style={styles.welcome}>
          <Text style={styles.eyebrow}>DESCUBRA UM MUNDO DE POSSIBILIDADES</Text>
          <Text style={styles.welcomeTitle}>
            O que você está{"\n"}
            <Text style={{ color: C.green }}>procurando hoje?</Text>
          </Text>
        </View>

        <TextInput
          style={styles.search}
          placeholder="Buscar em toda a MUVORA..."
          placeholderTextColor="#82909B"
          value={search}
          onChangeText={setSearch}
        />

        <View style={styles.banner}>
          <Text style={styles.bannerEyebrow}>MUVORA</Text>
          <Text style={styles.bannerTitle}>Tudo se encontra aqui.</Text>
          <Text style={styles.bannerText}>
            Pessoas, negócios e oportunidades em um só lugar.
          </Text>
        </View>

        <View style={styles.adsHeading}>
          <View>
            <Text style={styles.sectionTitle}>MUVORA ADS</Text>
            <Text style={styles.subtitle}>Marcas e oportunidades em destaque</Text>
          </View>
          <Pressable onPress={() => setPage('ads')}>
            <Text style={styles.seeAll}>Anunciar →</Text>
          </Pressable>
        </View>

        {renderAdBanner()}

        <Text style={styles.sectionTitle}>Explore todos os grupos</Text>
        <Text style={styles.subtitle}>Escolha uma área para começar</Text>
        {visibleGroups.map(groupButton)}

        <View style={styles.adsHeading}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Destaques do Marketplace</Text>
            <Text style={styles.subtitle}>Anúncios com promoção paga e ativa</Text>
          </View>
          <Pressable onPress={() => setPage('premiumListings')}>
            <Text style={styles.seeAll}>Ver todos →</Text>
          </Pressable>
        </View>
        {products.filter(product => premiumListingIds.includes(String(product.id))).slice(0, 5).length > 0
          ? products.filter(product => premiumListingIds.includes(String(product.id))).slice(0, 5).map(productCard)
          : <View style={styles.emptyCategory}>
              <Text style={styles.emptyCategoryIcon}>✦</Text>
              <Text style={styles.emptyCategoryTitle}>Em breve, novidades Premium</Text>
              <Text style={styles.emptyCategoryText}>Aqui aparecem somente anúncios com pagamento confirmado e promoção ativa.</Text>
            </View>
        }
      </>
    );
  }

  function renderPremiumListings() {
    const premiumProducts = products.filter(product =>
      premiumListingIds.includes(String(product.id))
    );
    return (
      <>
        {header('Anúncios Premium', 'Ofertas com promoção paga e ativa')}
        {premiumProducts.length > 0
          ? premiumProducts.map(productCard)
          : <View style={styles.emptyCategory}>
              <Text style={styles.emptyCategoryIcon}>✦</Text>
              <Text style={styles.emptyCategoryTitle}>Nenhum anúncio Premium ativo ainda</Text>
              <Text style={styles.emptyCategoryText}>Quando um vendedor contratar uma promoção e o pagamento for confirmado, o anúncio aparecerá aqui.</Text>
            </View>
        }
      </>
    );
  }

  function renderMarketplace() {
    const filtered = products.filter(p => {
      const publicLocation = getPublicLocation(p);

      const matchesSearch = (
        p.title + p.category + p.subcategory + p.seller +
        publicLocation + (p.propertyPurpose || '')
      ).toLowerCase().includes(search.toLowerCase());

      const matchesFilter =
        selectedFilter === 'Todas' || p.category === selectedFilter;

      return matchesSearch && matchesFilter;
    });

    return (
      <>
        {header('Marketplace', 'Produtos, imóveis e oportunidades')}

        <Pressable style={styles.primaryButton} onPress={() => {
          setSelectedCategory('Eletrônicos');
          setSelectedSubcategory('Celulares');
          setPage('publish');
        }}>
          <Text style={styles.primaryButtonText}>＋ Criar anúncio</Text>
        </Pressable>

        <Pressable style={styles.propertyShortcut} onPress={() => {
          setSelectedGroup(groups.find(g => g.id === 'realestate'));
          setSelectedModuleCategory('');
          setPage('group');
        }}>
          <Text style={styles.propertyShortcutIcon}>🏠</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.propertyShortcutTitle}>Anúncios de imóveis</Text>
            <Text style={styles.propertyShortcutText}>
              Comprar, alugar ou anunciar casas, apartamentos e terrenos.
            </Text>
          </View>
          <Text style={styles.arrow}>›</Text>
        </Pressable>

        <TextInput
          style={styles.search}
          placeholder="Buscar produtos e imóveis..."
          placeholderTextColor="#82909B"
          value={search}
          onChangeText={setSearch}
        />

        <Text style={styles.sectionTitle}>Categorias</Text>

        <View style={styles.marketCategoryGrid}>
          <Pressable
            style={[
              styles.marketCategory,
              selectedFilter === 'Todas' && styles.marketCategorySelected
            ]}
            onPress={() => setSelectedFilter('Todas')}
          >
            <Text style={styles.marketCategoryIcon}>🌎</Text>
            <Text style={styles.marketCategoryText}>Todas</Text>
          </Pressable>

          {marketplaceCategories.map(category => (
            <Pressable
              key={category.name}
              style={[
                styles.marketCategory,
                selectedFilter === category.name && styles.marketCategorySelected
              ]}
              onPress={() => setSelectedFilter(category.name)}
            >
              <Text style={styles.marketCategoryIcon}>{category.icon}</Text>
              <Text style={styles.marketCategoryText}>{category.name}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Anúncios disponíveis</Text>
        <Text style={styles.subtitle}>
          {filtered.length} anúncio(s) encontrado(s)
        </Text>

        {filtered.length === 0
          ? <Text style={styles.empty}>Nenhum anúncio encontrado nesta categoria.</Text>
          : filtered.map(productCard)}
      </>
    );
  }

  function renderGroup() {
    if (!selectedGroup) return null;
    if (selectedGroup.id === 'marketplace') return renderMarketplace();

    const info = moduleContent[selectedGroup.id];
    if (!info) return null;
    if (selectedGroup.id === 'travel') return renderTravelHome();

    return (
      <>
        {header(info.title, selectedGroup.desc)}

        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>{selectedGroup.icon} {info.title}</Text>
          <Text style={styles.bannerText}>
            Explore as opções disponíveis na MUVORA.
          </Text>
        </View>

        {selectedGroup.id === 'realestate' && (
          <>
            <Text style={styles.sectionTitle}>O que você procura?</Text>
            <Text style={styles.subtitle}>
              Escolha a finalidade para encontrar um imóvel.
            </Text>
            <View style={styles.propertyPurposeGrid}>
              {propertyPurposes.map(purpose => (
                <Pressable
                  key={purpose}
                  style={styles.propertyPurposeCard}
                  onPress={() => openModuleCategory(
                    purpose === 'Venda' ? 'Comprar' :
                    purpose === 'Aluguel' ? 'Alugar' : 'Temporada'
                  )}
                >
                  <Text style={styles.propertyPurposeIcon}>
                    {purpose === 'Venda' ? '🔑' :
                      purpose === 'Aluguel' ? '📋' : '🏖️'}
                  </Text>
                  <Text style={styles.propertyPurposeText}>
                    {purpose === 'Venda' ? 'Comprar imóvel' :
                      purpose === 'Aluguel' ? 'Alugar imóvel' : 'Temporada'}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              style={styles.primaryButton}
              onPress={() => startPropertyPublish('Casas')}
            >
              <Text style={styles.primaryButtonText}>＋ Anunciar meu imóvel</Text>
            </Pressable>
          </>
        )}

        <Text style={styles.sectionTitle}>Explore categorias</Text>
        <Text style={styles.subtitle}>
          Escolha uma categoria para abrir sua página.
        </Text>

        {info.sections.map(item => (
          <Pressable
            key={item}
            style={styles.groupCard}
            onPress={() => openModuleCategory(item)}
          >
            <Text style={styles.groupIcon}>
              {moduleCategoryIcons[selectedGroup.id]?.[item] || selectedGroup.icon}
            </Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.groupName}>{item}</Text>
              <Text style={styles.groupDescription}>Ver opções e anúncios</Text>
            </View>
            <Text style={styles.arrow}>→</Text>
          </Pressable>
        ))}

        {selectedGroup.id !== 'realestate' && (
          <Pressable
            style={styles.primaryButton}
            onPress={() => openModuleCategory(info.sections[0])}
          >
            <Text style={styles.primaryButtonText}>{info.action}</Text>
          </Pressable>
        )}
      </>
    );
  }

  function renderRealEstateCategory() {
    const category = selectedModuleCategory;

    let filtered = products.filter(p => p.category === 'Imóveis');

    if (category === 'Comprar') {
      filtered = filtered.filter(p => p.propertyPurpose === 'Venda');
    } else if (category === 'Alugar') {
      filtered = filtered.filter(p => p.propertyPurpose === 'Aluguel');
    } else if (category === 'Temporada') {
      filtered = filtered.filter(p => p.propertyPurpose === 'Temporada');
    } else {
      filtered = filtered.filter(p => p.subcategory === category);
    }

    const title =
      category === 'Comprar' ? 'Imóveis à venda' :
      category === 'Alugar' ? 'Imóveis para alugar' :
      category === 'Temporada' ? 'Imóveis por temporada' :
      category;

    return (
      <>
        <View style={styles.pageHeader}>
          <Pressable onPress={backToGroup}>
            <Text style={styles.back}>← Voltar para Imóveis</Text>
          </Pressable>
          <Text style={styles.pageTitle}>{title}</Text>
          <Text style={styles.subtitle}>
            Encontre oportunidades de imóveis na MUVORA.
          </Text>
        </View>

        <Pressable
          style={styles.primaryButton}
          onPress={() => startPropertyPublish(category)}
        >
          <Text style={styles.primaryButtonText}>＋ Anunciar imóvel</Text>
        </Pressable>

        <TextInput
          style={styles.search}
          placeholder="Buscar imóvel por nome ou localização..."
          placeholderTextColor="#82909B"
          value={search}
          onChangeText={setSearch}
        />

        <Text style={styles.sectionTitle}>
          {filtered.length} imóvel(is) encontrado(s)
        </Text>

        {filtered.filter(p => {
          const location = getPublicLocation(p);
          return (
            p.title + p.subcategory + location
          ).toLowerCase().includes(search.toLowerCase());
        }).length === 0 ? (
          <View style={styles.emptyCategory}>
            <Text style={styles.emptyCategoryIcon}>🏠</Text>
            <Text style={styles.emptyCategoryTitle}>
              Ainda não há imóveis nesta categoria
            </Text>
            <Text style={styles.emptyCategoryText}>
              Quando alguém publicar um imóvel nesta categoria, ele aparecerá aqui.
              Você também pode cadastrar seu próprio imóvel.
            </Text>
          </View>
        ) : (
          filtered.filter(p => {
            const location = getPublicLocation(p);
            return (
              p.title + p.subcategory + location
            ).toLowerCase().includes(search.toLowerCase());
          }).map(productCard)
        )}

        <Pressable style={styles.secondaryButton} onPress={backToGroup}>
          <Text style={styles.secondaryButtonText}>Ver outras categorias de imóveis</Text>
        </Pressable>
      </>
    );
  }

  function renderModuleCategory() {
    if (!selectedGroup || !selectedModuleCategory) return renderGroup();

    const info = moduleContent[selectedGroup.id];
    if (!info) return renderGroup();

    if (selectedGroup.id === 'realestate') {
      return renderRealEstateCategory();
    }
    if (selectedGroup.id === 'travel') return renderTravelHome();

    const descriptions = {
      services: 'Encontre profissionais, prestadores de serviços e empresas que atendem sua região.',
      delivery: 'Descubra estabelecimentos de alimentação e opções de entrega disponíveis.',
      vehicles: 'Consulte opções de veículos, modelos e oportunidades de compra.',
      travel: 'Conheça destinos, hospedagens, pacotes e experiências de viagem.',
      community: 'Participe de grupos, acompanhe publicações e encontre pessoas com interesses em comum.',
      wallet: 'Consulte as opções e informações relacionadas à sua carteira MUVORA.'
    };

    const categoryIcon =
      moduleCategoryIcons[selectedGroup.id]?.[selectedModuleCategory] ||
      selectedGroup.icon;

    return (
      <>
        <View style={styles.pageHeader}>
          <Pressable onPress={backToGroup}>
            <Text style={styles.back}>← Voltar para {info.title}</Text>
          </Pressable>
          <Text style={styles.pageTitle}>{selectedModuleCategory}</Text>
          <Text style={styles.subtitle}>{info.title} · MUVORA</Text>
        </View>

        <View style={styles.moduleCategoryBanner}>
          <Text style={styles.moduleCategoryIcon}>{categoryIcon}</Text>
          <Text style={styles.moduleCategoryTitle}>{selectedModuleCategory}</Text>
          <Text style={styles.moduleCategoryDescription}>
            {descriptions[selectedGroup.id] || 'Explore esta categoria na MUVORA.'}
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Explore esta categoria</Text>

        <View style={styles.infoBox}>
          <Text style={styles.infoText}>Você está na categoria:</Text>
          <Text style={styles.moduleCategoryName}>{selectedModuleCategory}</Text>
          <Text style={styles.groupDescription}>Grupo: {info.title}</Text>
        </View>

        <View style={styles.emptyCategory}>
          <Text style={styles.emptyCategoryIcon}>🔎</Text>
          <Text style={styles.emptyCategoryTitle}>
            Ainda não há anúncios cadastrados
          </Text>
          <Text style={styles.emptyCategoryText}>
            Esta categoria já está disponível para navegação. Os anúncios,
            profissionais, estabelecimentos ou informações aparecerão aqui
            quando forem cadastrados e conectados ao sistema.
          </Text>
        </View>

        <Pressable style={styles.primaryButton} onPress={backToGroup}>
          <Text style={styles.primaryButtonText}>Ver outras categorias</Text>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={goHome}>
          <Text style={styles.secondaryButtonText}>Voltar ao início</Text>
        </Pressable>
      </>
    );
  }

  function renderProduct() {
    if (!selectedProduct) return null;

    const images = selectedProduct.images || [];
    const publicLocation = getPublicLocation(selectedProduct);
    const isProperty = selectedProduct.category === 'Imóveis';

    return (
      <>
        {header(
          isProperty ? 'Detalhes do imóvel' : 'Detalhes do anúncio',
          selectedProduct.category
        )}

        <View style={styles.detailBox}>
          {images.length > 0 ? (
            <View style={styles.productGallery}>
              <ScrollView
                horizontal
                nestedScrollEnabled
                directionalLockEnabled
                scrollEnabled
                showsHorizontalScrollIndicator
                style={styles.productGalleryScroll}
                contentContainerStyle={styles.productGalleryContent}
                decelerationRate="fast"
              >
                {images.map((img, index) => (
                  <Image
                    key={index}
                    source={{ uri: typeof img === 'string' ? img : img.uri }}
                    style={styles.productDetailImage}
                    resizeMode="contain"
                  />
                ))}
              </ScrollView>
              {images.length > 1 ? (
                <Text style={styles.galleryHint}>← Deslize para os lados para ver todas as fotos →</Text>
              ) : null}
            </View>
          ) : (
            <Text style={styles.detailIcon}>{selectedProduct.icon}</Text>
          )}

          <Text style={styles.pageTitle}>{selectedProduct.title}</Text>

          {isProperty && (
            <View style={styles.propertyTag}>
              <Text style={styles.propertyTagText}>
                {selectedProduct.propertyPurpose === 'Venda'
                  ? 'À VENDA'
                  : selectedProduct.propertyPurpose === 'Aluguel'
                    ? 'PARA ALUGAR'
                    : 'TEMPORADA'}
              </Text>
            </View>
          )}

          <Text style={styles.productPrice}>
            {typeof selectedProduct.price === 'number'
              ? selectedProduct.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
              : selectedProduct.price}
          </Text>
          <Text style={styles.subtitle}>{selectedProduct.description}</Text>
        </View>

        {isProperty ? (
          <>
            <Text style={styles.sectionTitle}>Características do imóvel</Text>
            <View style={styles.propertyDetailsGrid}>
              <View style={styles.propertyDetailItem}>
                <Text style={styles.propertyDetailIcon}>🛏️</Text>
                <Text style={styles.propertyDetailValue}>
                  {selectedProduct.bedrooms || '—'}
                </Text>
                <Text style={styles.propertyDetailLabel}>Quartos</Text>
              </View>
              <View style={styles.propertyDetailItem}>
                <Text style={styles.propertyDetailIcon}>🚿</Text>
                <Text style={styles.propertyDetailValue}>
                  {selectedProduct.bathrooms || '—'}
                </Text>
                <Text style={styles.propertyDetailLabel}>Banheiros</Text>
              </View>
              <View style={styles.propertyDetailItem}>
                <Text style={styles.propertyDetailIcon}>🚗</Text>
                <Text style={styles.propertyDetailValue}>
                  {selectedProduct.parkingSpaces || '—'}
                </Text>
                <Text style={styles.propertyDetailLabel}>Vagas</Text>
              </View>
              <View style={styles.propertyDetailItem}>
                <Text style={styles.propertyDetailIcon}>📐</Text>
                <Text style={styles.propertyDetailValue}>
                  {selectedProduct.area ? `${selectedProduct.area} m²` : '—'}
                </Text>
                <Text style={styles.propertyDetailLabel}>Área construída</Text>
              </View>
              <View style={styles.propertyDetailItem}>
                <Text style={styles.propertyDetailIcon}>🌳</Text>
                <Text style={styles.propertyDetailValue}>
                  {selectedProduct.landArea ? `${selectedProduct.landArea} m²` : '—'}
                </Text>
                <Text style={styles.propertyDetailLabel}>Área do terreno</Text>
              </View>
            </View>

            <View style={styles.infoBox}>
              <Text style={styles.infoText}>
                Tipo: {selectedProduct.subcategory || 'Não informado'}
              </Text>
              <Text style={styles.infoText}>
                Finalidade: {selectedProduct.propertyPurpose || 'Não informada'}
              </Text>
              <Text style={styles.infoText}>
                Condomínio: {selectedProduct.condominium || 'Não informado'}
              </Text>
              <Text style={styles.infoText}>
                IPTU: {selectedProduct.iptu || 'Não informado'}
              </Text>
              <Text style={styles.infoText}>
                Localização: {publicLocation || 'Não informada'}
              </Text>
            </View>
          </>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Informações do produto</Text>
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>Categoria: {selectedProduct.category}</Text>
              <Text style={styles.infoText}>Subcategoria: {selectedProduct.subcategory || 'Não informada'}</Text>
              <Text style={styles.infoText}>Estado: {selectedProduct.condition || 'Não informado'}</Text>
              <Text style={styles.infoText}>Localização: {publicLocation || 'Não informada'}</Text>
              <Text style={styles.infoText}>Tipo de vendedor: {selectedProduct.type}</Text>
            </View>
          </>
        )}

        <Text style={styles.sectionTitle}>Informações do anunciante</Text>

        <View style={styles.groupCard}>
          <Text style={styles.groupIcon}>👤</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.groupName}>{selectedProduct.seller}</Text>
            <Text style={styles.groupDescription}>{selectedProduct.type}</Text>
          </View>
        </View>

        <Pressable
          style={styles.primaryButton}
          onPress={() => openSellerWhatsApp(selectedProduct)}
        >
          <Text style={styles.primaryButtonText}>💬 Conversar pelo WhatsApp</Text>
        </Pressable>

        <Pressable
          style={styles.secondaryButton}
          onPress={() => toggleFavorite(selectedProduct.id)}
        >
          <Text style={styles.secondaryButtonText}>
            {favorites.includes(selectedProduct.id)
              ? '♥ Remover dos favoritos'
              : '♡ Adicionar aos favoritos'}
          </Text>
        </Pressable>
      </>
    );
  }

  function renderPublish() {
    const categoryInfo = marketplaceCategories.find(
      item => item.name === selectedCategory
    );
    const isProperty = selectedCategory === 'Imóveis';

    return (
      <>
        {header(
          isProperty ? 'Anunciar imóvel' : 'Criar anúncio',
          isProperty ? 'Venda ou alugue seu imóvel na MUVORA' : 'Venda na MUVORA'
        )}

        {isProperty && (
          <View style={styles.propertyIntro}>
            <Text style={styles.propertyIntroIcon}>🏠</Text>
            <Text style={styles.propertyIntroTitle}>Seu imóvel na MUVORA</Text>
            <Text style={styles.propertyIntroText}>
              Cadastre casas, apartamentos, terrenos, sítios, chácaras e imóveis comerciais.
            </Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>
          {isProperty ? 'Fotos do imóvel' : 'Fotos do produto'}
        </Text>
        <Text style={styles.subtitle}>
          Adicione até 8 imagens para apresentar seu anúncio.
        </Text>

        <Pressable style={styles.photoPicker} onPress={pickProductImages}>
          <Text style={styles.photoPickerIcon}>📷</Text>
          <Text style={styles.photoPickerText}>Selecionar fotos da galeria</Text>
          <Text style={styles.subtitle}>{productImages.length}/8 fotos selecionadas</Text>
        </Pressable>

        {productImages.length > 0 && (
          <ScrollView
            horizontal
            nestedScrollEnabled
            directionalLockEnabled
            scrollEnabled
            showsHorizontalScrollIndicator
            style={styles.editPhotoScroll}
            contentContainerStyle={styles.editPhotoScrollContent}
          >
            {productImages.map((img, index) => (
              <View style={styles.productImagePreview} key={index}>
                <Image source={{ uri: img.uri }} style={styles.productPreviewImage} />
                <Pressable
                  style={styles.removePhoto}
                  onPress={() => removeProductImage(index)}
                >
                  <Text style={styles.removePhotoText}>×</Text>
                </Pressable>
              </View>
            ))}
          </ScrollView>
        )}

        <Text style={styles.sectionTitle}>Quem está anunciando?</Text>
        <View style={styles.chips}>
          {['Pessoa física', 'Loja'].map(type => (
            <Pressable
              key={type}
              style={[styles.chip, sellerType === type && styles.chipSelected]}
              onPress={() => setSellerType(type)}
            >
              <Text style={styles.chipText}>{type}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.fieldLabel}>
          {isProperty ? 'Título do imóvel' : 'Título do anúncio'}
        </Text>
        <TextInput
          style={styles.input}
          placeholder={
            isProperty
              ? 'Ex.: Casa com 3 quartos no bairro Centro'
              : 'Ex.: Smartphone em ótimo estado'
          }
          placeholderTextColor="#82909B"
          value={newTitle}
          onChangeText={setNewTitle}
        />

        <Text style={styles.sectionTitle}>
          {isProperty ? 'Tipo de imóvel' : 'Categoria do produto'}
        </Text>

        <View style={styles.categorySelector}>
          {marketplaceCategories.map(category => (
            <Pressable
              key={category.name}
              style={[
                styles.categoryOption,
                selectedCategory === category.name && styles.categoryOptionSelected
              ]}
              onPress={() => changeMarketplaceCategory(category.name)}
            >
              <Text style={styles.categoryOptionText}>
                {category.icon} {category.name}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.fieldLabel}>Subcategoria / tipo</Text>
        <Text style={styles.subtitle}>
          {isProperty
            ? 'Escolha o tipo de imóvel que está anunciando.'
            : 'Escolha o tipo de produto que está anunciando.'}
        </Text>

        <View style={styles.chips}>
          {(categoryInfo?.subcategories || []).map(sub => (
            <Pressable
              key={sub}
              style={[
                styles.chip,
                styles.subcategoryChip,
                selectedSubcategory === sub && styles.chipSelected
              ]}
              onPress={() => setSelectedSubcategory(sub)}
            >
              <Text style={styles.subcategoryIcon}>
                {subcategoryIcons[sub] || '📦'}
              </Text>
              <Text style={styles.chipText}>{sub}</Text>
            </Pressable>
          ))}
        </View>

        {isProperty ? (
          <>
            <Text style={styles.sectionTitle}>Finalidade do anúncio</Text>
            <View style={styles.propertyPurposeGrid}>
              {propertyPurposes.map(purpose => (
                <Pressable
                  key={purpose}
                  style={[
                    styles.propertyPurposeOption,
                    propertyPurpose === purpose && styles.propertyPurposeSelected
                  ]}
                  onPress={() => setPropertyPurpose(purpose)}
                >
                  <Text style={styles.propertyPurposeOptionIcon}>
                    {purpose === 'Venda' ? '🔑' :
                      purpose === 'Aluguel' ? '📋' : '🏖️'}
                  </Text>
                  <Text style={styles.propertyPurposeOptionText}>{purpose}</Text>
                  {propertyPurpose === purpose && (
                    <Text style={styles.propertyCheck}>✓</Text>
                  )}
                </Pressable>
              ))}
            </View>

            <Text style={styles.sectionTitle}>Características do imóvel</Text>

            <Text style={styles.fieldLabel}>Quantidade de quartos</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: 3"
              placeholderTextColor="#82909B"
              keyboardType="numeric"
              value={propertyBedrooms}
              onChangeText={setPropertyBedrooms}
            />

            <Text style={styles.fieldLabel}>Quantidade de banheiros</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: 2"
              placeholderTextColor="#82909B"
              keyboardType="numeric"
              value={propertyBathrooms}
              onChangeText={setPropertyBathrooms}
            />

            <Text style={styles.fieldLabel}>Vagas de garagem</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: 2"
              placeholderTextColor="#82909B"
              keyboardType="numeric"
              value={propertyParking}
              onChangeText={setPropertyParking}
            />

            <Text style={styles.fieldLabel}>Área construída (m²)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: 120"
              placeholderTextColor="#82909B"
              keyboardType="numeric"
              value={propertyArea}
              onChangeText={setPropertyArea}
            />

            <Text style={styles.fieldLabel}>Área do terreno (m²)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: 300"
              placeholderTextColor="#82909B"
              keyboardType="numeric"
              value={propertyAreaLand}
              onChangeText={setPropertyAreaLand}
            />

            <Text style={styles.fieldLabel}>Valor do condomínio (opcional)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: R$ 450,00"
              placeholderTextColor="#82909B"
              keyboardType="numeric"
              value={propertyCondominium}
              onChangeText={value => setPropertyCondominium(formatCurrencyInput(value))}
            />

            <Text style={styles.fieldLabel}>Valor do IPTU (opcional)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: R$ 1.200,00"
              placeholderTextColor="#82909B"
              keyboardType="numeric"
              value={propertyIptu}
              onChangeText={value => setPropertyIptu(formatCurrencyInput(value))}
            />
          </>
        ) : (
          <>
            <Text style={styles.fieldLabel}>Estado do produto</Text>
            <View style={styles.chips}>
              {['Novo', 'Usado', 'Seminovo'].map(condition => (
                <Pressable
                  key={condition}
                  style={[
                    styles.chip,
                    productCondition === condition && styles.chipSelected
                  ]}
                  onPress={() => setProductCondition(condition)}
                >
                  <Text style={styles.chipText}>{condition}</Text>
                </Pressable>
              ))}
            </View>
          </>
        )}

        <Text style={styles.fieldLabel}>Descrição</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          placeholder={
            isProperty
              ? 'Descreva o imóvel, localização, acabamento, diferenciais e condições...'
              : 'Descreva seu produto, características e condições...'
          }
          placeholderTextColor="#82909B"
          value={newDescription}
          onChangeText={setNewDescription}
          multiline
        />

        <Text style={styles.fieldLabel}>
          {isProperty ? 'Preço do imóvel / aluguel' : 'Preço em reais'}
        </Text>
        <TextInput
          style={styles.input}
          placeholder="R$ 0,00"
          placeholderTextColor="#82909B"
          keyboardType="numeric"
          value={newPrice}
          onChangeText={value => setNewPrice(formatCurrencyInput(value))}
        />

        <Text style={styles.fieldLabel}>WhatsApp do anunciante</Text>
        <Text style={styles.subtitle}>
          Informe seu número com DDD para que os interessados possam entrar em contato.
        </Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: (69) 99999-9999"
          placeholderTextColor="#82909B"
          keyboardType="phone-pad"
          value={sellerWhatsApp}
          onChangeText={setSellerWhatsApp}
        />

        <Text style={styles.sectionTitle}>Localização do anúncio</Text>
        <Text style={styles.subtitle}>
          Use o GPS para preencher o endereço automaticamente ou digite os dados manualmente.
        </Text>
        <Text style={styles.subtitle}>
          No navegador, as coordenadas são consultadas no Photon/OpenStreetMap para localizar o endereço.
        </Text>

        <Pressable
          style={styles.secondaryButton}
          onPress={getRealLocation}
          disabled={isGettingLocation}
        >
          <Text style={styles.secondaryButtonText}>
            {isGettingLocation
              ? 'Obtendo localização...'
              : '📍 Usar minha localização atual'}
          </Text>
        </Pressable>

        <Text style={styles.fieldLabel}>Rua / Avenida</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: Avenida Brasil"
          placeholderTextColor="#82909B"
          value={addressStreet}
          onChangeText={setAddressStreet}
        />

        <Text style={styles.fieldLabel}>Número</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: 1250"
          placeholderTextColor="#82909B"
          value={addressNumber}
          onChangeText={setAddressNumber}
        />

        <Text style={styles.fieldLabel}>CEP</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: 76800-000"
          placeholderTextColor="#82909B"
          value={addressZip}
          onChangeText={setAddressZip}
          keyboardType="numeric"
          maxLength={9}
        />

        <Text style={styles.fieldLabel}>Bairro</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: Centro"
          placeholderTextColor="#82909B"
          value={addressNeighborhood}
          onChangeText={setAddressNeighborhood}
        />

        <Text style={styles.fieldLabel}>Cidade *</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: Porto Velho"
          placeholderTextColor="#82909B"
          value={addressCity}
          onChangeText={setAddressCity}
        />

        <Text style={styles.fieldLabel}>Estado (UF ou nome) *</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: RO ou Rondônia"
          placeholderTextColor="#82909B"
          value={addressState}
          onChangeText={setAddressState}
        />

        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            * Cidade e estado são obrigatórios. Rua, número, CEP e bairro são opcionais.
            O endereço completo fica nos dados internos; somente bairro, cidade e estado
            são exibidos publicamente. {editingListing ? 'Você está alterando um anúncio já publicado.' : 'As informações e fotos serão salvas no Marketplace.'}
          </Text>
        </View>

        <Pressable style={styles.primaryButton} onPress={publishDemo} disabled={savingListing}>
          <Text style={styles.primaryButtonText}>
            {savingListing ? 'Salvando...' : editingListing ? 'Salvar alterações' : isProperty ? 'Publicar imóvel' : 'Publicar anúncio'}
          </Text>
        </Pressable>
        {editingListing ? <Pressable style={styles.secondaryButton} onPress={cancelEditListing}><Text style={styles.secondaryButtonText}>Cancelar edição</Text></Pressable> : null}
      </>
    );
  }

  async function loadTravelData() {
    setTravelLoading(true);
    try {
      // getSession() não gera AuthSessionMissingError quando o visitante
      // ainda não entrou; nesse caso, apenas retorna session: null.
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      setTravelAuthUser(sessionData?.session?.user || null);
      const [destinationsResult, offersResult] = await Promise.all([
        supabase
          .from('travel_destinations')
          .select('id,name,country,state,city,description,image_url')
          .eq('is_active', true)
          .order('name'),
        supabase
          .from('travel_offers')
          .select('id,owner_id,destination_id,title,description,price,departure_date,return_date,available_slots,status,created_at')
          .eq('status', 'active')
          .gt('available_slots', 0)
          .order('created_at', { ascending: false })
      ]);

      if (destinationsResult.error) throw destinationsResult.error;
      if (offersResult.error) throw offersResult.error;

      const loadedDestinations = destinationsResult.data || [];
      setTravelDestinations(loadedDestinations);
      setTravelDestinationId(old => old || loadedDestinations[0]?.id || '');
      setTravelOffers(offersResult.data || []);
    } catch (error) {
      Alert.alert('Viagens', error?.message || 'Não foi possível carregar as viagens.');
    } finally {
      setTravelLoading(false);
    }
  }

  async function loadMyTravelOffers() {
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!userData?.user) {
        Alert.alert('Entre na sua conta', 'Para consultar suas ofertas, é necessário estar autenticado na MUVORA.');
        return;
      }
      const { data, error } = await supabase
        .from('travel_offers')
        .select('id,owner_id,destination_id,title,description,price,departure_date,return_date,available_slots,status,created_at')
        .eq('owner_id', userData.user.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setMyTravelOffers(data || []);
      setPage('myTravelOffers');
    } catch (error) {
      Alert.alert('Minhas viagens', error?.message || 'Não foi possível carregar suas ofertas.');
    }
  }

  async function loadMyTravelBookings() {
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!userData?.user) {
        Alert.alert('Entre na sua conta', 'Para consultar suas reservas, é necessário estar autenticado na MUVORA.');
        return;
      }
      const { data, error } = await supabase
        .from('travel_bookings')
        .select('id,offer_id,customer_id,quantity,unit_price,total,status,created_at,travel_offers(title,departure_date,return_date,destination_id)')
        .eq('customer_id', userData.user.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setMyTravelBookings(data || []);
      setPage('myTravelBookings');
    } catch (error) {
      Alert.alert('Minhas reservas', error?.message || 'Não foi possível carregar suas reservas.');
    }
  }

  async function loadTravelOwnerBookings() {
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!userData?.user) {
        Alert.alert('Entre na sua conta', 'Para gerenciar reservas das suas ofertas, é necessário estar autenticado na MUVORA.');
        return;
      }
      const { data: offers, error: offersError } = await supabase
        .from('travel_offers')
        .select('id,title')
        .eq('owner_id', userData.user.id);
      if (offersError) throw offersError;
      const offerIds = (offers || []).map(item => item.id);
      if (!offerIds.length) {
        setTravelOwnerBookings([]);
        setPage('travelOwnerBookings');
        return;
      }
      const { data, error } = await supabase
        .from('travel_bookings')
        .select('id,offer_id,customer_id,quantity,unit_price,total,status,created_at')
        .in('offer_id', offerIds)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setTravelOwnerBookings((data || []).map(booking => ({
        ...booking,
        offer_title: offers.find(item => item.id === booking.offer_id)?.title || 'Viagem'
      })));
      setPage('travelOwnerBookings');
    } catch (error) {
      Alert.alert('Reservas recebidas', error?.message || 'Não foi possível carregar as reservas recebidas.');
    }
  }

  async function signInTravelAccount() {
    if (!travelAuthEmail.trim() || !travelAuthPassword) {
      Alert.alert('Informe seus dados', 'Digite seu e-mail e sua senha.');
      return;
    }
    try {
      setTravelSaving(true);
      const { data, error } = await supabase.auth.signInWithPassword({
        email: travelAuthEmail.trim(),
        password: travelAuthPassword
      });
      if (error) throw error;
      setTravelAuthUser(data.user || null);
      setTravelAuthPassword('');
      Alert.alert('Login realizado', 'Sua conta foi conectada à área de viagens.');
      await loadTravelData();
    } catch (error) {
      Alert.alert('Não foi possível entrar', error?.message || 'Confira seu e-mail e sua senha.');
    } finally {
      setTravelSaving(false);
    }
  }

  async function registerTravelAccount() {
    if (!travelAuthEmail.trim() || travelAuthPassword.length < 6) {
      Alert.alert('Dados inválidos', 'Informe um e-mail válido e uma senha com pelo menos 6 caracteres.');
      return;
    }
    try {
      setTravelSaving(true);
      const { data, error } = await supabase.auth.signUp({
        email: travelAuthEmail.trim(),
        password: travelAuthPassword
      });
      if (error) throw error;
      if (data.session) {
        setTravelAuthUser(data.user || null);
        setTravelAuthPassword('');
        Alert.alert('Conta criada', 'Sua conta foi criada e você já pode usar a área de viagens.');
        await loadTravelData();
      } else {
        Alert.alert('Confirme seu e-mail', 'A conta foi solicitada. Verifique seu e-mail para confirmar o cadastro e depois entre na MUVORA.');
      }
    } catch (error) {
      Alert.alert('Não foi possível criar a conta', error?.message || 'Verifique os dados e tente novamente.');
    } finally {
      setTravelSaving(false);
    }
  }

  async function sendTravelPasswordRecovery() {
    if (!travelAuthEmail.trim()) {
      Alert.alert('Informe seu e-mail', 'Digite o e-mail cadastrado para receber o link de recuperação.');
      return;
    }
    try {
      setTravelSaving(true);
      const { error } = await supabase.auth.resetPasswordForEmail(travelAuthEmail.trim(), {
        redirectTo: 'https://stalwart-zabaione-d4b57e.netlify.app'
      });
      if (error) throw error;
      Alert.alert('E-mail enviado', 'Confira sua caixa de entrada, Spam e Promoções. Abra o link pelo Expo Go para cadastrar uma nova senha.');
    } catch (error) {
      Alert.alert('Não foi possível enviar', error?.message || 'Tente novamente mais tarde.');
    } finally {
      setTravelSaving(false);
    }
  }

  async function saveTravelNewPassword() {
    if (travelNewPassword.length < 6) {
      Alert.alert('Senha muito curta', 'A nova senha precisa ter pelo menos 6 caracteres.');
      return;
    }
    if (travelNewPassword !== travelConfirmPassword) {
      Alert.alert('Senhas diferentes', 'Digite a mesma senha nos dois campos.');
      return;
    }
    try {
      setTravelSaving(true);
      const { data, error } = await supabase.auth.updateUser({ password: travelNewPassword });
      if (error) throw error;
      setTravelAuthUser(data.user || null);
      setTravelNewPassword('');
      setTravelConfirmPassword('');
      setTravelAuthPassword('');
      setTravelRecoveryMode(false);
      Alert.alert('Senha atualizada', 'Sua senha foi alterada. Agora você já pode acessar a área de Viagens.');
      await loadTravelData();
    } catch (error) {
      Alert.alert('Não foi possível alterar a senha', error?.message || 'Abra novamente o link de recuperação e tente outra vez.');
    } finally {
      setTravelSaving(false);
    }
  }

  async function signOutTravelAccount() {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setTravelAuthUser(null);
      Alert.alert('Sessão encerrada', 'Você saiu da conta nesta área.');
    } catch (error) {
      Alert.alert('Erro ao sair', error?.message || 'Não foi possível encerrar a sessão.');
    }
  }

  function openTravelHome() {
    setSelectedGroup(groups.find(item => item.id === 'travel'));
    setSelectedModuleCategory('');
    setPage('group');
    setActiveTab('Buscar');
    loadTravelData();
  }

  async function startTravelPublish() {
    try {
      // A publicação exige login. Sem sessão, permanece na página de Viagens,
      // onde o visitante pode entrar ou criar uma conta.
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const user = data?.session?.user || null;
      setTravelAuthUser(user);

      if (!user) {
        setPage('group');
        Alert.alert(
          'Entre na sua conta',
          'Para publicar uma viagem, entre ou crie sua conta nos campos exibidos nesta tela.'
        );
        return;
      }

      setTravelTitle('');
      setTravelDescription('');
      setTravelPrice('');
      setTravelDepartureDate('');
      setTravelReturnDate('');
      setTravelSlots('1');
      setTravelDestinationId(travelDestinations[0]?.id || '');
      setPage('travelPublish');
      if (!travelDestinations.length) await loadTravelData();
    } catch (error) {
      Alert.alert('Não foi possível verificar sua conta', error?.message || 'Tente entrar novamente.');
    }
  }

  function parseTravelPrice(value) {
    const normalized = String(value || '').trim().replace(/\s/g, '').replace(/R\$/gi, '').replace(/\./g, '').replace(',', '.');
    return Number(normalized);
  }

  async function publishTravelOffer() {
    const price = parseTravelPrice(travelPrice);
    const slots = Number.parseInt(travelSlots, 10);
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    if (!travelDestinationId || !travelTitle.trim() || !travelPrice.trim()) {
      Alert.alert('Dados incompletos', 'Selecione o destino e informe o título e o preço da viagem.');
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      Alert.alert('Preço inválido', 'Informe um preço válido. Exemplo: 850,00.');
      return;
    }
    if (!Number.isInteger(slots) || slots < 1) {
      Alert.alert('Vagas inválidas', 'Informe pelo menos uma vaga disponível.');
      return;
    }
    if (travelDepartureDate && !datePattern.test(travelDepartureDate)) {
      Alert.alert('Data inválida', 'Use o formato AAAA-MM-DD na data de ida.');
      return;
    }
    if (travelReturnDate && !datePattern.test(travelReturnDate)) {
      Alert.alert('Data inválida', 'Use o formato AAAA-MM-DD na data de volta.');
      return;
    }
    if (travelDepartureDate && travelReturnDate && travelReturnDate < travelDepartureDate) {
      Alert.alert('Datas inválidas', 'A data de volta não pode ser anterior à data de ida.');
      return;
    }

    setTravelSaving(true);
    try {
      // getSession() é a verificação correta para tratar visitante sem login.
      // getUser() pode retornar AuthSessionMissingError quando não há sessão.
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const authenticatedUser = sessionData?.session?.user || null;
      setTravelAuthUser(authenticatedUser);
      if (!authenticatedUser) {
        setPage('group');
        Alert.alert(
          'Entre na sua conta',
          'Sua viagem ainda não foi enviada. Entre ou crie sua conta na tela de Viagens e tente novamente.'
        );
        return;
      }

      const { data, error } = await supabase
        .from('travel_offers')
        .insert({
          owner_id: authenticatedUser.id,
          destination_id: travelDestinationId,
          title: travelTitle.trim(),
          description: travelDescription.trim() || null,
          price,
          departure_date: travelDepartureDate || null,
          return_date: travelReturnDate || null,
          available_slots: slots
        })
        .select('id,title,status,available_slots')
        .single();
      if (error) throw error;

      Alert.alert(
        'Oferta enviada!',
        `A viagem "${data.title}" foi cadastrada com status ${data.status}. Ela aparecerá na lista pública depois de ser ativada pelo fluxo administrativo autorizado.`,
        [{ text: 'OK', onPress: () => { setPage('group'); loadTravelData(); } }]
      );
    } catch (error) {
      Alert.alert('Não foi possível publicar', error?.message || 'Ocorreu um erro ao cadastrar a viagem.');
    } finally {
      setTravelSaving(false);
    }
  }

  async function bookTravelOffer(offer) {
    if (!offer) return;
    const quantity = Number.parseInt(travelQuantity, 10);
    if (!Number.isInteger(quantity) || quantity < 1) {
      Alert.alert('Quantidade inválida', 'Informe uma quantidade de pessoas válida.');
      return;
    }
    if (quantity > Number(offer.available_slots)) {
      Alert.alert('Vagas insuficientes', 'A quantidade solicitada é maior que as vagas disponíveis.');
      return;
    }

    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!userData?.user) {
        Alert.alert('Entre na sua conta', 'Para reservar uma viagem, é necessário estar autenticado na MUVORA.');
        return;
      }
      if (offer.owner_id === userData.user.id) {
        Alert.alert('Ação não permitida', 'Você não pode reservar sua própria oferta.');
        return;
      }

      setTravelSaving(true);
      const { data, error } = await supabase
        .from('travel_bookings')
        .insert({
          offer_id: offer.id,
          customer_id: userData.user.id,
          quantity,
          unit_price: 0,
          total: 0
        })
        .select('id,status,quantity,total')
        .single();
      if (error) throw error;

      Alert.alert('Reserva solicitada!', `Sua solicitação foi registrada. Status: ${data.status}. Total calculado pelo sistema: R$ ${Number(data.total).toFixed(2).replace('.', ',')}.`);
      setTravelQuantity('1');
      setPage('group');
      await loadTravelData();
    } catch (error) {
      Alert.alert('Não foi possível reservar', error?.message || 'A oferta pode não ter mais vagas disponíveis. Atualize a lista e tente novamente.');
    } finally {
      setTravelSaving(false);
    }
  }

  async function changeTravelBookingStatus(booking, nextStatus, isOwner = false) {
    const message = nextStatus === 'cancelled'
      ? 'Deseja realmente cancelar esta reserva?'
      : `Deseja alterar o status para ${nextStatus}?`;
    Alert.alert('Confirmar ação', message, [
      { text: 'Voltar', style: 'cancel' },
      {
        text: 'Confirmar',
        onPress: async () => {
          try {
            setTravelSaving(true);
            const { error } = await supabase
              .from('travel_bookings')
              .update({ status: nextStatus })
              .eq('id', booking.id);
            if (error) throw error;
            Alert.alert('Reserva atualizada', 'O status foi atualizado.');
            if (isOwner) await loadTravelOwnerBookings();
            else await loadMyTravelBookings();
            await loadTravelData();
          } catch (error) {
            Alert.alert('Não foi possível atualizar', error?.message || 'A alteração foi recusada pelas regras de segurança.');
          } finally {
            setTravelSaving(false);
          }
        }
      }
    ]);
  }

  function travelOfferCard(offer) {
    const destination = travelDestinations.find(item => item.id === offer.destination_id);
    const place = destination
      ? [destination.city, destination.state, destination.country].filter(Boolean).join(' - ')
      : 'Destino não informado';
    return (
      <Pressable key={offer.id} style={styles.infoBox} onPress={() => {
        setSelectedTravelOffer(offer);
        setPage('travelDetail');
      }}>
        <Text style={styles.groupName}>✈️ {offer.title}</Text>
        <Text style={styles.groupDescription}>{place}</Text>
        <Text style={styles.productPrice}>R$ {Number(offer.price).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
        <Text style={styles.infoText}>📅 Ida: {offer.departure_date || 'A combinar'} · Volta: {offer.return_date || 'A combinar'}</Text>
        <Text style={styles.infoText}>🎟️ {offer.available_slots} vaga(s) disponível(is)</Text>
        <Text style={{ color: C.green, fontWeight: '800', marginTop: 8 }}>Ver detalhes →</Text>
      </Pressable>
    );
  }

  function renderTravelHome() {
    return (
      <>
        {header('Viagens e Turismo', 'Descubra destinos, pacotes e experiências na MUVORA')}
        {travelRecoveryMode ? (
          <View style={styles.infoBox}>
            <Text style={styles.groupName}>🔐 Criar nova senha</Text>
            <Text style={styles.noticeText}>Digite sua nova senha para recuperar o acesso à sua conta.</Text>
            <Text style={styles.fieldLabel}>Nova senha</Text>
            <TextInput style={styles.input} placeholder="Mínimo de 6 caracteres" placeholderTextColor="#82909B" value={travelNewPassword} onChangeText={setTravelNewPassword} secureTextEntry />
            <Text style={styles.fieldLabel}>Confirmar nova senha</Text>
            <TextInput style={styles.input} placeholder="Digite a senha novamente" placeholderTextColor="#82909B" value={travelConfirmPassword} onChangeText={setTravelConfirmPassword} secureTextEntry />
            <Pressable style={styles.primaryButton} disabled={travelSaving} onPress={saveTravelNewPassword}><Text style={styles.primaryButtonText}>{travelSaving ? 'Salvando...' : 'Salvar nova senha'}</Text></Pressable>
          </View>
        ) : !travelAuthUser ? (
          <View style={styles.infoBox}>
            <Text style={styles.groupName}>Entre ou crie sua conta para publicar e reservar</Text>
            <Text style={styles.fieldLabel}>E-mail</Text>
            <TextInput style={styles.input} placeholder="seu@email.com" placeholderTextColor="#82909B" value={travelAuthEmail} onChangeText={setTravelAuthEmail} keyboardType="email-address" autoCapitalize="none" />
            <Text style={styles.fieldLabel}>Senha</Text>
            <TextInput style={styles.input} placeholder="Mínimo de 6 caracteres" placeholderTextColor="#82909B" value={travelAuthPassword} onChangeText={setTravelAuthPassword} secureTextEntry />
            <Pressable style={styles.primaryButton} disabled={travelSaving} onPress={signInTravelAccount}><Text style={styles.primaryButtonText}>{travelSaving ? 'Aguarde...' : 'Entrar'}</Text></Pressable>
            <Pressable style={styles.secondaryButton} disabled={travelSaving} onPress={registerTravelAccount}><Text style={styles.secondaryButtonText}>Criar conta</Text></Pressable>
            <Pressable disabled={travelSaving} onPress={sendTravelPasswordRecovery} style={{ paddingVertical: 12, alignItems: 'center' }}><Text style={{ color: C.green, fontWeight: '800' }}>Esqueci minha senha</Text></Pressable>
            <Text style={styles.noticeText}>O cadastro pode exigir confirmação do e-mail, conforme as configurações de autenticação do Supabase.</Text>
          </View>
        ) : (
          <View style={styles.infoBox}>
            <Text style={styles.groupName}>Conectado: {travelAuthUser.email || 'Conta MUVORA'}</Text>
            <Pressable onPress={signOutTravelAccount}><Text style={[styles.back, { marginTop: 8 }]}>Sair desta conta</Text></Pressable>
          </View>
        )}
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>✈️ Sua próxima viagem começa aqui</Text>
          <Text style={styles.bannerText}>Encontre ofertas de viagem ou publique sua própria experiência para outras pessoas reservarem.</Text>
        </View>
        <Pressable style={styles.primaryButton} onPress={startTravelPublish}>
          <Text style={styles.primaryButtonText}>＋ Publicar uma viagem</Text>
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={loadMyTravelOffers}>
          <Text style={styles.secondaryButtonText}>Minhas ofertas de viagem</Text>
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={loadMyTravelBookings}>
          <Text style={styles.secondaryButtonText}>Minhas reservas</Text>
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={loadTravelOwnerBookings}>
          <Text style={styles.secondaryButtonText}>Reservas recebidas nas minhas ofertas</Text>
        </Pressable>
        <Text style={styles.sectionTitle}>Viagens disponíveis</Text>
        {travelLoading ? <Text style={styles.empty}>Carregando ofertas...</Text> : null}
        {!travelLoading && travelOffers.length === 0 ? (
          <View style={styles.emptyCategory}>
            <Text style={styles.emptyCategoryIcon}>🧳</Text>
            <Text style={styles.emptyCategoryTitle}>Nenhuma viagem ativa no momento</Text>
            <Text style={styles.emptyCategoryText}>As ofertas aparecerão aqui depois de serem publicadas e ativadas.</Text>
          </View>
        ) : travelOffers.map(travelOfferCard)}
        <Pressable style={styles.secondaryButton} onPress={goHome}>
          <Text style={styles.secondaryButtonText}>Voltar ao início</Text>
        </Pressable>
      </>
    );
  }

  function renderTravelPublish() {
    return (
      <>
        {header('Publicar viagem', 'Cadastre uma oferta para receber solicitações de reserva')}
        <Pressable onPress={() => setPage('group')}><Text style={styles.back}>← Voltar para Viagens</Text></Pressable>
        <Text style={styles.fieldLabel}>Destino</Text>
        {travelDestinations.length === 0 ? (
          <View style={styles.notice}><Text style={styles.noticeText}>Não há destinos ativos cadastrados. Cadastre um destino ativo no Supabase antes de publicar.</Text></View>
        ) : (
          <View style={styles.categorySelector}>
            {travelDestinations.map(destination => (
              <Pressable key={destination.id} style={[styles.categoryOption, travelDestinationId === destination.id && styles.categoryOptionSelected]} onPress={() => setTravelDestinationId(destination.id)}>
                <Text style={styles.categoryOptionText}>{destination.name}{destination.city ? ` · ${destination.city}` : ''}</Text>
              </Pressable>
            ))}
          </View>
        )}
        <Text style={styles.fieldLabel}>Título da viagem</Text>
        <TextInput style={styles.input} placeholder="Ex.: Pacote de fim de semana em Porto Velho" placeholderTextColor="#82909B" value={travelTitle} onChangeText={setTravelTitle} />
        <Text style={styles.fieldLabel}>Descrição</Text>
        <TextInput style={[styles.input, styles.multiline]} placeholder="Descreva o que está incluído na viagem..." placeholderTextColor="#82909B" value={travelDescription} onChangeText={setTravelDescription} multiline />
        <Text style={styles.fieldLabel}>Preço por pessoa (R$)</Text>
        <TextInput style={styles.input} placeholder="Ex.: 850,00" placeholderTextColor="#82909B" value={travelPrice} onChangeText={setTravelPrice} keyboardType="decimal-pad" />
        <Text style={styles.fieldLabel}>Data de ida (opcional · AAAA-MM-DD)</Text>
        <TextInput style={styles.input} placeholder="2027-01-15" placeholderTextColor="#82909B" value={travelDepartureDate} onChangeText={setTravelDepartureDate} />
        <Text style={styles.fieldLabel}>Data de volta (opcional · AAAA-MM-DD)</Text>
        <TextInput style={styles.input} placeholder="2027-01-20" placeholderTextColor="#82909B" value={travelReturnDate} onChangeText={setTravelReturnDate} />
        <Text style={styles.fieldLabel}>Quantidade de vagas</Text>
        <TextInput style={styles.input} placeholder="Ex.: 10" placeholderTextColor="#82909B" value={travelSlots} onChangeText={setTravelSlots} keyboardType="number-pad" />
        <View style={styles.notice}><Text style={styles.noticeText}>A oferta será criada como pendente. Ela só aparecerá na lista pública quando for ativada pelo fluxo administrativo autorizado. A integração de pagamento ainda não faz parte deste fluxo.</Text></View>
        <Pressable style={styles.primaryButton} disabled={travelSaving || !travelDestinations.length} onPress={publishTravelOffer}>
          <Text style={styles.primaryButtonText}>{travelSaving ? 'Enviando...' : 'Enviar oferta para análise'}</Text>
        </Pressable>
      </>
    );
  }

  function renderTravelDetail() {
    const offer = selectedTravelOffer;
    if (!offer) return renderTravelHome();
    const destination = travelDestinations.find(item => item.id === offer.destination_id);
    const place = destination ? [destination.city, destination.state, destination.country].filter(Boolean).join(' - ') : 'Destino';
    return (
      <>
        <Pressable onPress={() => setPage('group')}><Text style={styles.back}>← Voltar para Viagens</Text></Pressable>
        <View style={styles.detailBox}>
          <Text style={styles.detailIcon}>✈️</Text>
          <Text style={styles.pageTitle}>{offer.title}</Text>
          <Text style={styles.subtitle}>{place}</Text>
          <Text style={styles.productPrice}>R$ {Number(offer.price).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} por pessoa</Text>
        </View>
        <View style={styles.infoBox}>
          <Text style={styles.infoText}>Descrição: {offer.description || 'Sem descrição adicional.'}</Text>
          <Text style={styles.infoText}>Ida: {offer.departure_date || 'A combinar'}</Text>
          <Text style={styles.infoText}>Volta: {offer.return_date || 'A combinar'}</Text>
          <Text style={styles.infoText}>Vagas: {offer.available_slots}</Text>
        </View>
        <Text style={styles.fieldLabel}>Quantidade de pessoas</Text>
        <TextInput style={styles.input} value={travelQuantity} onChangeText={setTravelQuantity} keyboardType="number-pad" />
        <Pressable style={styles.primaryButton} disabled={travelSaving} onPress={() => bookTravelOffer(offer)}>
          <Text style={styles.primaryButtonText}>{travelSaving ? 'Processando...' : 'Solicitar reserva'}</Text>
        </Pressable>
        <Text style={styles.noticeText}>A solicitação começa como pendente. A confirmação depende do responsável pela oferta. Não há cobrança integrada nesta etapa.</Text>
      </>
    );
  }

  function renderMyTravelOffers() {
    return (
      <>
        {header('Minhas ofertas', 'Viagens que você publicou')}
        {myTravelOffers.length === 0 ? <Text style={styles.empty}>Você ainda não publicou ofertas de viagem.</Text> : myTravelOffers.map(offer => {
          const destination = travelDestinations.find(item => item.id === offer.destination_id);
          return <View key={offer.id} style={styles.infoBox}>
            <Text style={styles.groupName}>{offer.title}</Text>
            <Text style={styles.infoText}>Status: {offer.status}</Text>
            <Text style={styles.infoText}>Preço: R$ {Number(offer.price).toFixed(2).replace('.', ',')}</Text>
            <Text style={styles.infoText}>Vagas disponíveis: {offer.available_slots}</Text>
            <Text style={styles.infoText}>Destino: {destination?.name || 'Destino cadastrado'}</Text>
          </View>;
        })}
        <Pressable style={styles.secondaryButton} onPress={() => setPage('group')}><Text style={styles.secondaryButtonText}>Voltar para Viagens</Text></Pressable>
      </>
    );
  }

  function renderMyTravelBookings() {
    return (
      <>
        {header('Minhas reservas', 'Solicitações que você fez')}
        {myTravelBookings.length === 0 ? <Text style={styles.empty}>Você ainda não fez reservas de viagem.</Text> : myTravelBookings.map(booking => (
          <View key={booking.id} style={styles.infoBox}>
            <Text style={styles.groupName}>{booking.travel_offers?.title || 'Viagem'}</Text>
            <Text style={styles.infoText}>Status: {booking.status}</Text>
            <Text style={styles.infoText}>Pessoas: {booking.quantity}</Text>
            <Text style={styles.infoText}>Total: R$ {Number(booking.total).toFixed(2).replace('.', ',')}</Text>
            {booking.status === 'pending' ? <Pressable style={styles.secondaryButton} onPress={() => changeTravelBookingStatus(booking, 'cancelled')}><Text style={styles.secondaryButtonText}>Cancelar reserva</Text></Pressable> : null}
          </View>
        ))}
        <Pressable style={styles.secondaryButton} onPress={() => setPage('group')}><Text style={styles.secondaryButtonText}>Voltar para Viagens</Text></Pressable>
      </>
    );
  }

  function renderTravelOwnerBookings() {
    return (
      <>
        {header('Reservas recebidas', 'Solicitações feitas nas suas ofertas')}
        {travelOwnerBookings.length === 0 ? <Text style={styles.empty}>Você ainda não recebeu reservas.</Text> : travelOwnerBookings.map(booking => (
          <View key={booking.id} style={styles.infoBox}>
            <Text style={styles.groupName}>{booking.offer_title}</Text>
            <Text style={styles.infoText}>Status: {booking.status}</Text>
            <Text style={styles.infoText}>Quantidade: {booking.quantity}</Text>
            <Text style={styles.infoText}>Total: R$ {Number(booking.total).toFixed(2).replace('.', ',')}</Text>
            {booking.status === 'pending' ? <View>
              <Pressable style={styles.primaryButton} onPress={() => changeTravelBookingStatus(booking, 'confirmed', true)}><Text style={styles.primaryButtonText}>Confirmar reserva</Text></Pressable>
              <Pressable style={styles.secondaryButton} onPress={() => changeTravelBookingStatus(booking, 'cancelled', true)}><Text style={styles.secondaryButtonText}>Cancelar reserva</Text></Pressable>
            </View> : null}
            {booking.status === 'confirmed' ? <Pressable style={styles.secondaryButton} onPress={() => changeTravelBookingStatus(booking, 'completed', true)}><Text style={styles.secondaryButtonText}>Marcar como concluída</Text></Pressable> : null}
          </View>
        ))}
        <Pressable style={styles.secondaryButton} onPress={() => setPage('group')}><Text style={styles.secondaryButtonText}>Voltar para Viagens</Text></Pressable>
      </>
    );
  }

  function renderAds() {
    return (
      <>
        {header('MUVORA ADS', 'Divulgue sua marca para mais pessoas')}

        <View style={styles.adsIntro}>
          <Text style={styles.adsIntroIcon}>📢</Text>
          <Text style={styles.adsIntroTitle}>Seu negócio em evidência.</Text>
          <Text style={styles.adsIntroText}>
            Crie campanhas com imagens ou vídeos e tenha seu anúncio
            em espaços patrocinados da MUVORA.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Como funciona?</Text>

        {[
          'Escolha o formato da sua divulgação.',
          'Defina o período da campanha.',
          'Envie sua imagem ou vídeo.',
          'Aguarde a análise e aprovação.',
          'A veiculação dependerá da confirmação real do pagamento e da aprovação.'
        ].map((item, index) => (
          <View style={styles.stepRow} key={item}>
            <Text style={styles.stepNumber}>{index + 1}</Text>
            <Text style={styles.stepText}>{item}</Text>
          </View>
        ))}

        <Text style={styles.sectionTitle}>Planos de divulgação</Text>

        {plans.map(plan => (
          <View style={styles.planCard} key={plan.name}>
            <View style={{ flex: 1 }}>
              <Text style={styles.planName}>{plan.name}</Text>
              <Text style={styles.planDescription}>{plan.description}</Text>
              <Text style={styles.planDays}>{plan.days} dias de divulgação</Text>
            </View>
            <Text style={styles.planPrice}>{plan.price}</Text>
          </View>
        ))}

        <Text style={styles.noticeText}>
          Valores ilustrativos para planejamento inicial. Os preços,
          condições e disponibilidade dos espaços ainda precisam ser definidos.
        </Text>

        <Pressable style={styles.primaryButton} onPress={() => setPage('createAd')}>
          <Text style={styles.primaryButtonText}>＋ Criar minha campanha</Text>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={() => setPage('myAds')}>
          <Text style={styles.secondaryButtonText}>Ver minhas campanhas</Text>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={() => setPage('subscriptions')}>
          <Text style={styles.secondaryButtonText}>🏪 Conhecer assinaturas para lojas</Text>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={() => setPage('paymentHistory')}>
          <Text style={styles.secondaryButtonText}>💳 Histórico MUVORA Pay</Text>
        </Pressable>
      </>
    );
  }

  function renderCreateAd() {
    return (
      <>
        {header('Criar campanha', 'Prepare sua divulgação')}

        <Text style={styles.fieldLabel}>Nome do anunciante</Text>
        <TextInput
          style={styles.input}
          placeholder="Nome da pessoa ou empresa"
          placeholderTextColor="#82909B"
          value={adAdvertiser}
          onChangeText={setAdAdvertiser}
        />

        <Text style={styles.fieldLabel}>Título da campanha</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: Promoção especial"
          placeholderTextColor="#82909B"
          value={adTitle}
          onChangeText={setAdTitle}
        />

        <Text style={styles.fieldLabel}>Descrição</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          placeholder="Conte o que deseja divulgar..."
          placeholderTextColor="#82909B"
          value={adDescription}
          onChangeText={setAdDescription}
          multiline
        />

        <Text style={styles.sectionTitle}>Formato do anúncio</Text>
        <View style={styles.chips}>
          {['Imagem', 'Vídeo'].map(format => (
            <Pressable
              key={format}
              style={[styles.chip, adFormat === format && styles.chipSelected]}
              onPress={() => changeAdFormat(format)}
            >
              <Text style={styles.chipText}>
                {format === 'Imagem' ? '🖼️ ' : '🎬 '}{format}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Arquivo da divulgação</Text>
        <Pressable
          style={styles.mediaPickerButton}
          onPress={pickAdMedia}
          disabled={isPickingMedia}
        >
          <Text style={styles.mediaPickerText}>
            {isPickingMedia
              ? 'Abrindo galeria...'
              : adFormat === 'Vídeo'
                ? '🎬 Escolher vídeo da galeria'
                : '🖼️ Escolher imagem da galeria'}
          </Text>
        </Pressable>

        {selectedMedia && (
          <View style={styles.mediaPreviewBox}>
            <Text style={styles.previewTitle}>Pré-visualização do anúncio</Text>

            {selectedMedia.type === 'video' ? (
              <AdVideoPreview uri={selectedMedia.uri} style={styles.mediaPreview} />
            ) : (
              <Image
                source={{ uri: selectedMedia.uri }}
                style={styles.mediaPreview}
                resizeMode="contain"
              />
            )}

            <Text style={styles.fileName}>Arquivo: {selectedMedia.fileName}</Text>

            <Pressable
              style={styles.removeMediaButton}
              onPress={() => setSelectedMedia(null)}
            >
              <Text style={styles.removeMediaText}>✕ Remover mídia</Text>
            </Pressable>
          </View>
        )}

        {!selectedMedia && (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>Ainda não foi selecionado nenhum arquivo.</Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>Escolha um plano</Text>

        {plans.map(plan => (
          <Pressable
            key={plan.name}
            style={[
              styles.planCard,
              adPlan === plan.name && styles.planSelected
            ]}
            onPress={() => setAdPlan(plan.name)}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.planName}>{plan.name}</Text>
              <Text style={styles.planDescription}>{plan.days} dias</Text>
            </View>
            <Text style={styles.planPrice}>{plan.price}</Text>
            <Text style={styles.planCheck}>{adPlan === plan.name ? '✓' : '○'}</Text>
          </Pressable>
        ))}

        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            Plano selecionado: {adPlan}. Você verá o resumo e a forma de pagamento
            na próxima tela. Nenhuma cobrança será realizada nesta versão.
          </Text>
        </View>

        <Pressable style={styles.primaryButton} onPress={openAdCheckout}>
          <Text style={styles.primaryButtonText}>Continuar para pagamento →</Text>
        </Pressable>
      </>
    );
  }

  function renderMyAds() {
    const myMarketplaceListings = products.filter(product => product.userId && authUser?.id && String(product.userId) === String(authUser.id));
    return (
      <>
        {header('Meus anúncios', 'Gerencie o que você colocou à venda')}
        <Text style={styles.sectionTitle}>Anúncios do Marketplace</Text>
        {myMarketplaceListings.length === 0 ? <Text style={styles.empty}>Você ainda não publicou anúncios nesta conta.</Text> : myMarketplaceListings.map(product => (
          <View style={styles.myAdCard} key={String(product.id)}>
            <View style={styles.myAdTop}>
              {product.images?.[0]?.uri ? <Image source={{ uri: product.images[0].uri }} style={styles.productCardImage} /> : <Text style={styles.adIconSmall}>{product.icon || '📦'}</Text>}
              <View style={{ flex: 1 }}>
                <Text style={styles.groupName}>{product.title}</Text>
                <Text style={styles.groupDescription}>{product.category} · {product.subcategory || 'Anúncio'}</Text>
                <Text style={styles.productPrice}>{typeof product.price === 'number' ? `R$ ${product.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : product.price}</Text>
              </View>
            </View>
            <Text style={styles.groupDescription}>{getPublicLocation(product)}</Text>
            <View style={styles.adminActions}>
              <Pressable style={styles.adminApprove} onPress={() => openProduct(product)}><Text style={styles.adminActionText}>VER ANÚNCIO</Text></Pressable>
              <Pressable style={styles.adminSuspend} onPress={() => startEditListing(product)}><Text style={styles.adminActionText}>✎ EDITAR</Text></Pressable>
              <Pressable style={styles.adminReject} onPress={() => deleteMarketplaceListing(product)}><Text style={styles.adminActionText}>EXCLUIR</Text></Pressable>
              <Pressable style={styles.promoteAdButton} onPress={() => startPromoteListing(product)}><Text style={styles.adminActionText}>✦ IMPULSIONAR</Text></Pressable>
            </View>
          </View>
        ))}
        <View style={{ height: 12 }} />
        <Text style={styles.sectionTitle}>Minhas campanhas ADS</Text>

        <Pressable style={styles.primaryButton} onPress={() => setPage('createAd')}>
          <Text style={styles.primaryButtonText}>＋ Nova campanha</Text>
        </Pressable>

        {ads.length === 0 ? (
          <Text style={styles.empty}>Você ainda não possui campanhas.</Text>
        ) : (
          ads.map(ad => (
            <View style={styles.myAdCard} key={ad.id}>
              <View style={styles.myAdTop}>
                <Text style={styles.adIconSmall}>{ad.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.groupName}>{ad.title}</Text>
                  <Text style={styles.groupDescription}>
                    {ad.advertiser} · {ad.format}
                  </Text>
                </View>
              </View>

              {renderAdMedia(ad, true)}

              <Text style={styles.myAdPlan}>Plano: {ad.plan || 'Demonstrativo'}</Text>
              <Text style={styles.myAdStatus}>Situação: {ad.status}</Text>

              {ad.duration ? (
                <Text style={styles.groupDescription}>
                  Duração: {ad.duration} dias · {ad.price}
                </Text>
              ) : null}
            </View>
          ))
        )}

        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            As campanhas exibidas aqui são exemplos e rascunhos locais.
            Ainda não representam campanhas aprovadas ou pagas.
          </Text>
        </View>
      </>
    );
  }

  function renderSubscriptions() {
    return (
      <>
        {header('Assinaturas MUVORA', 'Planos para lojas e empresas')}

        <View style={styles.adsIntro}>
          <Text style={styles.adsIntroIcon}>🏪</Text>
          <Text style={styles.adsIntroTitle}>Sua empresa na MUVORA</Text>
          <Text style={styles.adsIntroText}>
            Planos mensais planejados para negócios que desejam apresentar
            seus produtos, serviços e marca dentro da plataforma.
          </Text>
        </View>

        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            ATENÇÃO: os preços e benefícios abaixo são ilustrativos.
            Ainda não são ofertas comerciais definitivas e não geram
            uma assinatura real.
          </Text>
        </View>

        {subscriptionPlans.map(plan => (
          <View style={styles.subscriptionCard} key={plan.id}>
            <Text style={styles.subscriptionAudience}>{plan.audience}</Text>
            <Text style={styles.subscriptionName}>{plan.name}</Text>

            <View style={styles.subscriptionPriceRow}>
              <Text style={styles.subscriptionPrice}>{plan.price}</Text>
              <Text style={styles.subscriptionPeriod}>/ mês</Text>
            </View>

            {plan.features.map(feature => (
              <Text style={styles.subscriptionFeature} key={feature}>
                ✓ {feature}
              </Text>
            ))}

            <Pressable
              style={styles.primaryButton}
              onPress={() => openSubscriptionCheckout(plan)}
            >
              <Text style={styles.primaryButtonText}>Selecionar plano</Text>
            </Pressable>
          </View>
        ))}

        <Pressable style={styles.secondaryButton} onPress={() => setPage('paymentHistory')}>
          <Text style={styles.secondaryButtonText}>Ver histórico de pedidos</Text>
        </Pressable>
      </>
    );
  }

  function renderCheckout() {
    if (!selectedBillingItem) {
      return (
        <>
          {header('Checkout MUVORA Pay', 'Resumo do pedido')}
          <Text style={styles.empty}>Nenhum plano foi selecionado.</Text>
          <Pressable style={styles.primaryButton} onPress={() => setPage('ads')}>
            <Text style={styles.primaryButtonText}>Voltar aos planos</Text>
          </Pressable>
        </>
      );
    }

    return (
      <>
        {header('MUVORA Pay', 'Revise seu pedido')}

        <View style={styles.checkoutCard}>
          <Text style={styles.checkoutEyebrow}>RESUMO DO PEDIDO</Text>
          <Text style={styles.checkoutName}>{selectedBillingItem.name}</Text>
          <Text style={styles.checkoutDescription}>{selectedBillingItem.type}</Text>
          <Text style={styles.checkoutDescription}>{selectedBillingItem.description}</Text>

          {!!selectedBillingItem.advertiser && (
            <Text style={styles.checkoutDescription}>
              Anunciante: {selectedBillingItem.advertiser}
            </Text>
          )}

          <View style={styles.checkoutDivider} />
          <Text style={styles.checkoutTotalLabel}>Valor demonstrativo</Text>
          <Text style={styles.checkoutTotal}>{selectedBillingItem.price}</Text>
        </View>

        <Text style={styles.sectionTitle}>Forma de pagamento</Text>
        <Text style={styles.subtitle}>
          Escolha uma opção para visualizar o fluxo demonstrativo.
        </Text>

        {['Pix', 'Cartão de crédito'].map(method => (
          <Pressable
            key={method}
            style={[
              styles.paymentMethodCard,
              paymentMethod === method && styles.paymentMethodSelected
            ]}
            onPress={() => setPaymentMethod(method)}
          >
            <Text style={styles.paymentMethodIcon}>
              {method === 'Pix' ? '⚡' : '💳'}
            </Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.groupName}>{method}</Text>
              <Text style={styles.groupDescription}>
                Opção prevista para integração futura
              </Text>
            </View>
            <Text style={styles.planCheck}>
              {paymentMethod === method ? '✓' : '○'}
            </Text>
          </Pressable>
        ))}

        <View style={styles.paymentWarning}>
          <Text style={styles.paymentWarningTitle}>⚠️ Pagamento ainda não conectado</Text>
          <Text style={styles.noticeText}>
            Esta tela é apenas uma demonstração da experiência de compra.
            Não será gerado código Pix, não serão solicitados dados de cartão
            e nenhuma cobrança será enviada ao Mercado Pago.
          </Text>
        </View>

        <Pressable style={styles.primaryButton} onPress={registerDemoOrder}>
          <Text style={styles.primaryButtonText}>Registrar pedido demonstrativo</Text>
        </Pressable>

        <Pressable
          style={styles.secondaryButton}
          onPress={() => setPage(
            selectedBillingItem.type === 'Assinatura MUVORA'
              ? 'subscriptions'
              : 'createAd'
          )}
        >
          <Text style={styles.secondaryButtonText}>Voltar e alterar o pedido</Text>
        </Pressable>
      </>
    );
  }

  function renderPaymentHistory() {
    return (
      <>
        {header('Histórico MUVORA Pay', 'Seus pedidos demonstrativos')}

        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            Os pedidos desta lista são registros locais deste aparelho.
            Não representam pagamentos recebidos ou transações confirmadas.
          </Text>
        </View>

        <View style={styles.adminGrid}>
          <View style={styles.adminStat}>
            <Text style={styles.adminNumber}>{purchases.length}</Text>
            <Text style={styles.adminLabel}>Pedidos registrados</Text>
          </View>
          <View style={styles.adminStat}>
            <Text style={styles.adminNumber}>R$ 0,00</Text>
            <Text style={styles.adminLabel}>Pagamentos reais</Text>
          </View>
        </View>

        {purchases.length === 0 ? (
          <View style={styles.emptyCategory}>
            <Text style={styles.emptyCategoryIcon}>🧾</Text>
            <Text style={styles.emptyCategoryTitle}>Nenhum pedido registrado</Text>
            <Text style={styles.emptyCategoryText}>
              Quando você testar um plano ou campanha pelo checkout,
              o pedido demonstrativo aparecerá aqui.
            </Text>
          </View>
        ) : (
          purchases.map(order => (
            <View style={styles.orderCard} key={order.id}>
              <View style={styles.orderTop}>
                <Text style={styles.orderIcon}>🧾</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.groupName}>{order.item}</Text>
                  <Text style={styles.groupDescription}>{order.type}</Text>
                </View>
              </View>

              <Text style={styles.orderPrice}>{order.price}</Text>
              <Text style={styles.orderInfo}>Pedido: {order.id}</Text>
              <Text style={styles.orderInfo}>Forma escolhida: {order.method}</Text>
              <Text style={styles.orderInfo}>Data: {order.date}</Text>
              <Text style={styles.orderStatus}>{order.status}</Text>
            </View>
          ))
        )}

        <Pressable style={styles.secondaryButton} onPress={() => setPage('subscriptions')}>
          <Text style={styles.secondaryButtonText}>Conhecer assinaturas</Text>
        </Pressable>
      </>
    );
  }

  function renderAdmin() {
    const totalAds = ads.length;
    const pendingAds = ads.filter(ad =>
      ad.status === 'Demonstrativo' ||
      ad.status === 'Rascunho demonstrativo' ||
      ad.status === 'Pendente' ||
      ad.status === 'Aguardando pagamento e integração'
    ).length;
    const approvedAds = ads.filter(ad => ad.status === 'Aprovado (local)').length;
    const rejectedAds = ads.filter(ad =>
      ad.status === 'Reprovado (local)' ||
      ad.status === 'Suspenso (local)'
    ).length;

    return (
      <>
        {header('Painel Administrativo', 'Central de controle MUVORA')}

        <View style={styles.adminWarning}>
          <Text style={styles.adminWarningTitle}>⚠️ Modo administrativo temporário</Text>
          <Text style={styles.noticeText}>
            Painel sem login. As alterações são locais e não são gravadas
            no Supabase. Não use esta versão para administrar dados reais.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Visão geral</Text>

        <View style={styles.adminGrid}>
          <View style={styles.adminStat}>
            <Text style={styles.adminNumber}>{totalAds}</Text>
            <Text style={styles.adminLabel}>Campanhas</Text>
          </View>
          <View style={styles.adminStat}>
            <Text style={styles.adminNumber}>{pendingAds}</Text>
            <Text style={styles.adminLabel}>Pendentes</Text>
          </View>
          <View style={styles.adminStat}>
            <Text style={styles.adminNumber}>{approvedAds}</Text>
            <Text style={styles.adminLabel}>Aprovadas localmente</Text>
          </View>
          <View style={styles.adminStat}>
            <Text style={styles.adminNumber}>{rejectedAds}</Text>
            <Text style={styles.adminLabel}>Reprovadas/suspensas</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>MUVORA Pay — demonstração</Text>

        <View style={styles.adminGrid}>
          <View style={styles.adminStat}>
            <Text style={styles.adminNumber}>{purchases.length}</Text>
            <Text style={styles.adminLabel}>Pedidos demonstrativos</Text>
          </View>
          <View style={styles.adminStat}>
            <Text style={styles.adminNumber}>R$ 0,00</Text>
            <Text style={styles.adminLabel}>Receita real recebida</Text>
          </View>
        </View>

        <Text style={styles.noticeText}>
          Receita real: R$ 0,00. Integração de pagamento pendente.
          Os pedidos registrados nesta versão não são cobranças.
        </Text>

        <Pressable style={styles.primaryButton} onPress={() => setPage('paymentHistory')}>
          <Text style={styles.primaryButtonText}>Ver pedidos MUVORA Pay</Text>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={() => setPage('subscriptions')}>
          <Text style={styles.secondaryButtonText}>Gerenciar planos de assinatura</Text>
        </Pressable>

        <Text style={styles.sectionTitle}>Gerenciamento da plataforma</Text>

        {[
          { icon: '🛍️', title: 'Marketplace', description: `${products.length} anúncios cadastrados localmente` },
          { icon: '🏠', title: 'Imóveis', description: `${products.filter(p => p.category === 'Imóveis').length} imóveis cadastrados localmente` },
          { icon: '📢', title: 'MUVORA ADS', description: `${ads.length} campanhas cadastradas localmente` },
          { icon: '🏪', title: 'Lojas e empresas', description: 'Gerenciamento em desenvolvimento' },
          { icon: '👥', title: 'Usuários', description: 'Cadastro em desenvolvimento' },
          { icon: '💰', title: 'Pagamentos', description: 'Gateway ainda não integrado' },
          { icon: '📊', title: 'Relatórios', description: 'Estatísticas reais ainda não conectadas' }
        ].map(item => (
          <View style={styles.adminMenuCard} key={item.title}>
            <Text style={styles.adminMenuIcon}>{item.icon}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.groupName}>{item.title}</Text>
              <Text style={styles.groupDescription}>{item.description}</Text>
            </View>
          </View>
        ))}

        <Text style={styles.sectionTitle}>Gerenciar campanhas MUVORA ADS</Text>

        {ads.map(ad => (
          <View style={styles.adminAdCard} key={ad.id}>
            <View style={styles.myAdTop}>
              <Text style={styles.adIconSmall}>{ad.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.groupName}>{ad.title}</Text>
                <Text style={styles.groupDescription}>
                  {ad.advertiser} · {ad.format}
                </Text>
              </View>
            </View>

            {renderAdMedia(ad, true)}

            <Text style={styles.myAdPlan}>Plano: {ad.plan || 'Não informado'}</Text>
            <Text style={styles.myAdStatus}>Situação: {ad.status}</Text>

            <View style={styles.adminActions}>
              <Pressable
                style={styles.adminApprove}
                onPress={() => updateAdStatus(ad.id, 'Aprovado (local)')}
              >
                <Text style={styles.adminActionText}>Aprovar localmente</Text>
              </Pressable>
              <Pressable
                style={styles.adminReject}
                onPress={() => updateAdStatus(ad.id, 'Reprovado (local)')}
              >
                <Text style={styles.adminActionText}>Reprovar</Text>
              </Pressable>
              <Pressable
                style={styles.adminSuspend}
                onPress={() => updateAdStatus(ad.id, 'Suspenso (local)')}
              >
                <Text style={styles.adminActionText}>Suspender</Text>
              </Pressable>
            </View>
          </View>
        ))}

        <Pressable style={styles.secondaryButton} onPress={goHome}>
          <Text style={styles.secondaryButtonText}>Voltar para a MUVORA</Text>
        </Pressable>
      </>
    );
  }

  function renderFavorites() {
    const saved = products.filter(p => favorites.includes(p.id));

    return (
      <>
        {header('Meus favoritos', 'Anúncios que você salvou')}
        {saved.length === 0
          ? <Text style={styles.empty}>Você ainda não salvou anúncios.</Text>
          : saved.map(productCard)}
      </>
    );
  }

  async function pickProfilePhoto() {
    if (!authUser?.id) {
      Alert.alert('Entre na sua conta', 'Faça login para adicionar uma foto de perfil.');
      return;
    }
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permissão necessária', 'Permita o acesso à galeria para escolher sua foto.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1],
        quality: 0.85, base64: true
      });
      if (result.canceled || !result.assets?.[0]) return;
      const photo = result.assets[0];
      if (!photo.base64) throw new Error('Não foi possível ler a foto. Escolha outra imagem.');
      setProfilePhotoUploading(true);
      const mimeType = String(photo.mimeType || 'image/jpeg').toLowerCase();
      const extension = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
      const imageBytes = base64ToUint8Array(photo.base64);
      const filePath = `${authUser.id}/avatar-${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from('muvora-profile-photos')
        .upload(filePath, imageBytes.buffer, { contentType: mimeType, upsert: true });
      if (uploadError) throw uploadError;
      const { data: publicData } = supabase.storage
        .from('muvora-profile-photos').getPublicUrl(filePath);
      const avatarUrl = `${publicData.publicUrl}?v=${Date.now()}`;
      const { error: saveError } = await supabase.from('profiles').upsert({
        id: authUser.id, full_name: profileData.full_name || '',
        phone: profileData.phone || '', avatar_url: avatarUrl
      }, { onConflict: 'id' });
      if (saveError) throw saveError;
      setProfileData(old => ({ ...old, avatar_url: avatarUrl }));
      Alert.alert('Foto atualizada', 'Sua foto de perfil foi salva.');
    } catch (error) {
      Alert.alert('Não foi possível atualizar a foto', error?.message || 'Tente novamente.');
    } finally {
      setProfilePhotoUploading(false);
    }
  }

  async function saveProfile() {
    if (!authUser?.id) return;
    if (!profileData.full_name.trim()) {
      Alert.alert('Nome obrigatório', 'Informe seu nome para salvar o perfil.');
      return;
    }
    try {
      setProfileSaving(true);
      const updates = {
        id: authUser.id,
        full_name: profileData.full_name.trim(),
        phone: profileData.phone.trim(),
        avatar_url: profileData.avatar_url || ''
      };
      const { error } = await supabase.from('profiles')
        .upsert(updates, { onConflict: 'id' });
      if (error) throw error;
      const { error: authError } = await supabase.auth.updateUser({
        data: { full_name: updates.full_name }
      });
      if (authError) console.log('Nome salvo no perfil; metadados não atualizados:', authError.message);
      Alert.alert('Perfil atualizado', 'Seus dados foram salvos com sucesso.');
      setPage('home');
      setActiveTab('Perfil');
    } catch (error) {
      Alert.alert('Erro ao salvar', error?.message || 'Não foi possível salvar seus dados.');
    } finally {
      setProfileSaving(false);
    }
  }

  function renderEditProfile() {
    return (
      <>
        {header('Meus dados', 'Gerencie suas informações pessoais')}
        <View style={styles.profileBox}>
          <Pressable onPress={pickProfilePhoto} disabled={profilePhotoUploading} style={styles.avatarPicker}>
            {profileData.avatar_url
              ? <Image source={{ uri: profileData.avatar_url }} style={styles.avatarImage} />
              : <Text style={styles.profileAvatar}>👤</Text>}
            <Text style={styles.avatarPickerText}>{profilePhotoUploading ? 'Enviando foto...' : '📷 Alterar foto'}</Text>
          </Pressable>
          <Text style={styles.groupName}>{profileData.full_name || 'Seu perfil MUVORA'}</Text>
          <Text style={styles.subtitle}>{authUser?.email || ''}</Text>
        </View>
        <Text style={styles.fieldLabel}>Nome completo</Text>
        <TextInput style={styles.input} value={profileData.full_name}
          onChangeText={value => setProfileData(old => ({ ...old, full_name: value }))}
          placeholder="Seu nome completo" placeholderTextColor={C.muted} />
        <Text style={styles.fieldLabel}>Telefone / WhatsApp</Text>
        <TextInput style={styles.input} value={profileData.phone}
          onChangeText={value => setProfileData(old => ({ ...old, phone: value }))}
          placeholder="(00) 00000-0000" placeholderTextColor={C.muted}
          keyboardType="phone-pad" />
        <Text style={styles.fieldLabel}>E-mail da conta</Text>
        <TextInput style={[styles.input, { opacity: 0.7 }]} value={authUser?.email || ''}
          editable={false} placeholderTextColor={C.muted} />
        <Pressable style={styles.primaryButton} onPress={saveProfile} disabled={profileSaving}>
          <Text style={styles.primaryButtonText}>{profileSaving ? 'Salvando...' : 'Salvar alterações'}</Text>
        </Pressable>
      </>
    );
  }

  function renderProfile() {
    return (
      <>
        {header('Minha conta', 'Seu espaço na MUVORA')}

        <View style={styles.profileBox}>
          <Pressable onPress={pickProfilePhoto} disabled={profilePhotoUploading} style={styles.avatarPicker}>
            {profileData.avatar_url
              ? <Image source={{ uri: profileData.avatar_url }} style={styles.avatarImage} />
              : <Text style={styles.profileAvatar}>👤</Text>}
            <Text style={styles.avatarPickerText}>{profilePhotoUploading ? 'Enviando foto...' : '📷 Adicionar foto'}</Text>
          </Pressable>
          <Text style={styles.groupName}>{profileData.full_name || authUser?.user_metadata?.full_name || 'Bem-vindo à MUVORA'}</Text>
          <Text style={styles.subtitle}>{authUser?.email || 'Conta MUVORA'}</Text>
          <Pressable onPress={() => setPage('editProfile')} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>Editar meu perfil</Text>
          </Pressable>
        </View>

        {[
          { name: 'Meus dados', page: 'editProfile' },
          { name: 'Meus anúncios', page: 'myAds' },
          { name: 'Minhas compras', page: 'paymentHistory' },
          { name: 'MUVORA Pay', page: 'paymentHistory' },
          { name: 'Assinaturas para lojas', page: 'subscriptions' },
          { name: 'Minhas campanhas ADS', page: 'myAds' },
          { name: 'Mensagens', page: null },
          { name: 'Endereços', page: null },
          { name: 'Configurações', page: 'editProfile' },
          { name: 'Ajuda e suporte', page: null }
        ].map(item => (
          <Pressable
            key={item.name}
            style={styles.groupCard}
            onPress={() => {
              if (item.page) setPage(item.page);
              else Alert.alert(item.name, 'Esta página será implementada na próxima etapa.');
            }}
          >
            <Text style={styles.groupName}>{item.name}</Text>
            <Text style={styles.arrow}>›</Text>
          </Pressable>
        ))}

        <Pressable style={styles.secondaryButton} onPress={() => setPage('ads')}>
          <Text style={styles.secondaryButtonText}>📢 Anunciar no MUVORA ADS</Text>
        </Pressable>
        
<Pressable
  onPress={handleLogout}
  style={{
    backgroundColor: '#7D2630',
    padding: 17,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 20
  }}
>
  <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' }}>
    Sair da conta
  </Text>
</Pressable>

      </>
    );
  }

  function renderContent() {
    if (page === 'admin') return renderAdmin();
    if (page === 'group') return renderGroup();
    if (page === 'groupCategory') return renderModuleCategory();
    if (page === 'product') return renderProduct();
    if (page === 'publish') return renderPublish();
    if (page === 'ads') return renderAds();
    if (page === 'createAd') return renderCreateAd();
    if (page === 'myAds') return renderMyAds();
    if (page === 'promoteListing') return renderListingPromotion();
    if (page === 'subscriptions') return renderSubscriptions();
    if (page === 'checkout') return renderCheckout();
    if (page === 'paymentHistory') return renderPaymentHistory();
    if (page === 'editProfile') return renderEditProfile();
    if (page === 'premiumListings') return renderPremiumListings();
        if (page === 'travelPublish') return renderTravelPublish();
    if (page === 'travelDetail') return renderTravelDetail();
    if (page === 'myTravelOffers') return renderMyTravelOffers();
    if (page === 'myTravelBookings') return renderMyTravelBookings();
    if (page === 'travelOwnerBookings') return renderTravelOwnerBookings();

    if (activeTab === 'Favoritos') return renderFavorites();
    if (activeTab === 'Perfil') return renderProfile();
    if (activeTab === 'Buscar') return renderMarketplace();

    return renderHome();
  }

  // TELA DE CARREGAMENTO
  if (authLoading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center', alignItems: 'center' }}>
        <StatusBar barStyle="light-content" />
        <Text style={{ color: C.green, fontSize: 24, fontWeight: 'bold' }}>
          MUVORA
        </Text>
        <Text style={{ color: C.white, marginTop: 12 }}>
          Carregando sua conta...
        </Text>
      </SafeAreaView>
    );
  }

  // BLOQUEAR APLICATIVO SEM LOGIN
  if (!authUser) {
  console.log('USUÁRIO AUTENTICADO:', authUser);
console.log('CARREGAMENTO:', authLoading);
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <StatusBar barStyle="light-content" />
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 25 }}>
          <View style={{ alignItems: 'center', marginBottom: 35 }}>
            <Text style={{ color: C.green, fontSize: 38, fontWeight: 'bold' }}>
              MUVORA
            </Text>
            <Text style={{ color: C.white, fontSize: 16, marginTop: 8 }}>
              Tudo se encontra aqui.
            </Text>
          </View>

          <Text style={{ color: C.white, fontSize: 25, fontWeight: 'bold', marginBottom: 8 }}>
            {authMode === 'register' ? 'Criar minha conta' : 'Bem-vindo de volta!'}
          </Text>

          <Text style={{ color: '#AAB7C0', marginBottom: 22 }}>
            {authMode === 'register' ? 'Cadastre-se para começar.' : 'Entre para acessar a MUVORA.'}
          </Text>

          {authMode === 'register' && (
            <TextInput
              placeholder="Seu nome completo"
              placeholderTextColor="#89969F"
              value={authName}
              onChangeText={setAuthName}
              style={{ backgroundColor: C.card, color: C.white, padding: 16, borderRadius: 12, marginBottom: 12 }}
            />
          )}

          <TextInput
            placeholder="Seu e-mail"
            placeholderTextColor="#89969F"
            value={authEmail}
            onChangeText={setAuthEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            style={{ backgroundColor: C.card, color: C.white, padding: 16, borderRadius: 12, marginBottom: 12 }}
          />

          <TextInput
            placeholder="Sua senha"
            placeholderTextColor="#89969F"
            value={authPassword}
            onChangeText={setAuthPassword}
            secureTextEntry
            style={{ backgroundColor: C.card, color: C.white, padding: 16, borderRadius: 12, marginBottom: 18 }}
          />

          <Pressable
            onPress={authMode === 'register' ? handleRegister : handleLogin}
            style={{ backgroundColor: C.green, padding: 17, borderRadius: 12, alignItems: 'center' }}
          >
            <Text style={{ color: '#101820', fontWeight: 'bold', fontSize: 16 }}>
              {authMode === 'register' ? 'CRIAR CONTA' : 'ENTRAR'}
            </Text>
          </Pressable>

          {authMode === 'login' && (
            <Pressable onPress={handlePasswordRecovery} style={{ padding: 16, alignItems: 'center' }}>
              <Text style={{ color: C.green }}>Esqueci minha senha</Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
            style={{ padding: 14, alignItems: 'center' }}
          >
            <Text style={{ color: C.white }}>
              {authMode === 'register' ? 'Já tenho conta. Fazer login' : 'Não tenho conta. Criar cadastro'}
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      <View style={styles.header}>
        <Pressable onPress={handleLogoPress}>
          <Text style={styles.logo}>
            MUVORA<Text style={{ color: C.green }}>.</Text>
          </Text>
          <Text style={styles.slogan}>Tudo se encontra aqui.</Text>
          <Text style={styles.connection}>{statusBanco}</Text>
        </Pressable>

        <Pressable
          style={styles.profileButton}
          onPress={() => {
            setPage('home');
            setActiveTab('Perfil');
          }}
        >
          <Text style={{ fontSize: 20 }}>👤</Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {renderContent()}
      </ScrollView>

      <View style={styles.bottomNav}>
        {[
          { name: 'Início', icon: '⌂' },
          { name: 'Buscar', icon: '⌕' },
          { name: 'Favoritos', icon: '♡' },
          { name: 'Perfil', icon: '○' }
        ].map(tab => (
          <Pressable
            key={tab.name}
            style={styles.navItem}
            onPress={() => {
              setPage('home');
              setSelectedGroup(null);
              setSelectedProduct(null);
              setSelectedModuleCategory('');
              setActiveTab(tab.name);

              if (tab.name === 'Buscar') {
                setSearch('');
                setSelectedFilter('Todas');
              }
            }}
          >
            <Text style={[
              styles.navIcon,
              activeTab === tab.name && styles.navActive
            ]}>
              {tab.icon}
            </Text>
            <Text style={[
              styles.navLabel,
              activeTab === tab.name && styles.navActive
            ]}>
              {tab.name}
            </Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },

  header: {
    backgroundColor: C.bg, paddingHorizontal: 22,
    paddingTop: 12, paddingBottom: 15,
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center'
  },

  logo: {
    color: C.white, fontSize: 27,
    fontWeight: '900', letterSpacing: 2
  },

  slogan: { color: C.muted, fontSize: 11, marginTop: 2 },
  connection: { color: C.green, fontSize: 10, marginTop: 5 },

  profileButton: {
    width: 43, height: 43, borderRadius: 15,
    backgroundColor: '#24333E',
    alignItems: 'center', justifyContent: 'center'
  },

  content: { paddingHorizontal: 20, paddingBottom: 35 },

  welcome: { marginTop: 20, marginBottom: 20 },
  eyebrow: {
    color: C.green, fontSize: 10,
    fontWeight: '800', letterSpacing: 1
  },
  welcomeTitle: {
    color: C.white, fontSize: 29,
    fontWeight: '900', marginTop: 12
  },

  search: {
    backgroundColor: C.white, borderRadius: 14,
    padding: 16, color: C.bg, marginBottom: 22,
    fontSize: 14
  },

  banner: {
    backgroundColor: C.darkGreen, padding: 20,
    borderRadius: 19, marginBottom: 27
  },
  bannerEyebrow: { color: '#73E2D3', fontWeight: '800', fontSize: 10 },
  bannerTitle: {
    color: C.white, fontSize: 23,
    fontWeight: '900', marginTop: 9
  },
  bannerText: {
    color: '#C1E2DC', fontSize: 12,
    marginTop: 8, lineHeight: 18
  },

  sectionTitle: {
    color: C.white, fontSize: 19,
    fontWeight: '800', marginTop: 20, marginBottom: 9
  },
  subtitle: { color: C.muted, fontSize: 12, marginBottom: 13 },

  groupCard: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 15,
    padding: 15, flexDirection: 'row',
    alignItems: 'center', marginBottom: 10, gap: 12
  },
  groupIcon: { fontSize: 25, color: C.green },
  groupName: { color: C.white, fontSize: 14, fontWeight: '800' },
  groupDescription: { color: C.muted, fontSize: 11, marginTop: 4 },
  arrow: { color: C.green, fontSize: 23 },

  productCard: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 15,
    padding: 12, flexDirection: 'row',
    alignItems: 'center', marginBottom: 10, gap: 12
  },
  productIconBox: {
    width: 75, height: 75, borderRadius: 12,
    backgroundColor: '#263A45',
    alignItems: 'center', justifyContent: 'center'
  },
  productIcon: { fontSize: 32 },
  productCardImage: {
    width: 75, height: 75,
    borderRadius: 12, backgroundColor: '#263A45'
  },
  premiumTag: { color: C.gold, fontSize: 9, fontWeight: '900', letterSpacing: 0.6, marginBottom: 4 },
  productTitle: { color: C.white, fontSize: 14, fontWeight: '800' },
  productDescription: { color: C.muted, fontSize: 11, marginTop: 4 },
  productPrice: {
    color: C.green, fontSize: 15,
    fontWeight: '900', marginTop: 7
  },
  productLocation: { color: C.muted, fontSize: 10, marginTop: 5 },
  favorite: { color: C.green, fontSize: 25, padding: 5 },
  propertyMiniInfo: { color: C.muted, fontSize: 10, marginTop: 4 },

  pageHeader: { marginTop: 12, marginBottom: 15 },
  back: { color: C.green, fontSize: 13, marginBottom: 13 },
  pageTitle: { color: C.white, fontSize: 24, fontWeight: '900' },

  primaryButton: {
    backgroundColor: C.green,
    padding: 16,
    borderRadius: 13,
    alignItems: 'center',
    marginVertical: 12,
  },
  primaryButtonText: { color: C.bg, fontWeight: '900', fontSize: 14 },

  secondaryButton: {
    borderWidth: 1, borderColor: C.green,
    padding: 15, borderRadius: 13,
    alignItems: 'center', marginTop: 10
  },
  secondaryButtonText: { color: C.green, fontWeight: '800' },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 15 },
  chip: {
    backgroundColor: C.card, borderColor: C.border,
    borderWidth: 1, padding: 10, borderRadius: 20
  },
  chipSelected: { backgroundColor: C.darkGreen, borderColor: C.green },
  chipText: { color: C.white, fontSize: 11 },

  subcategoryChip: {
    flexDirection: 'row', alignItems: 'center',
    gap: 7, paddingHorizontal: 12,
    paddingVertical: 10, borderRadius: 13
  },
  subcategoryIcon: { fontSize: 19 },

  marketCategoryGrid: {
    flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'space-between', gap: 9, marginBottom: 10
  },
  marketCategory: {
    width: '48%', minHeight: 83,
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 14,
    padding: 12, justifyContent: 'center'
  },
  marketCategorySelected: {
    borderColor: C.green, backgroundColor: C.darkGreen
  },
  marketCategoryIcon: { fontSize: 23, marginBottom: 6 },
  marketCategoryText: { color: C.white, fontSize: 11, fontWeight: '800' },

  categorySelector: {
    flexDirection: 'row', flexWrap: 'wrap',
    gap: 8, marginTop: 7
  },
  categoryOption: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 12, padding: 10
  },
  categoryOptionSelected: {
    backgroundColor: C.darkGreen, borderColor: C.green
  },
  categoryOptionText: { color: C.white, fontSize: 11 },

  photoPicker: {
    backgroundColor: '#193B3A', borderWidth: 1,
    borderColor: C.green, borderStyle: 'dashed',
    borderRadius: 15, padding: 20,
    alignItems: 'center', marginBottom: 15
  },
  photoPickerIcon: { fontSize: 32, marginBottom: 8 },
  photoPickerText: {
    color: C.green, fontWeight: '900',
    fontSize: 13, marginBottom: 8
  },
  productImagePreview: {
    width: 105, height: 105,
    marginRight: 10, marginBottom: 12, position: 'relative'
  },
  productPreviewImage: {
    width: 105, height: 105,
    borderRadius: 12, backgroundColor: C.card
  },
  removePhoto: {
    position: 'absolute', top: 4, right: 4,
    width: 25, height: 25, borderRadius: 13,
    backgroundColor: '#8B3038',
    alignItems: 'center', justifyContent: 'center'
  },
  removePhotoText: {
    color: C.white, fontSize: 19,
    fontWeight: '900', lineHeight: 22
  },

  detailBox: {
    backgroundColor: C.card, borderRadius: 18,
    padding: 22, alignItems: 'center', marginBottom: 15
  },
  detailIcon: { fontSize: 75, marginBottom: 15 },
  productGallery: {
    width: '100%', alignSelf: 'stretch', marginBottom: 12
  },
  productGalleryScroll: {
    width: '100%', height: 178, flexGrow: 0
  },
  productGalleryContent: {
    alignItems: 'center', paddingHorizontal: 2
  },
  productDetailImage: {
    width: 220, height: 165,
    borderRadius: 12, marginRight: 10,
    backgroundColor: '#101820'
  },
  galleryHint: {
    color: C.muted, fontSize: 10,
    textAlign: 'center', marginTop: 7
  },
  editPhotoScroll: { flexGrow: 0, width: '100%' },
  editPhotoScrollContent: { paddingRight: 8 },
  infoBox: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 14,
    padding: 15, marginBottom: 15
  },
  infoText: { color: C.white, fontSize: 12, marginVertical: 5 },

  moduleCategoryBanner: {
    backgroundColor: C.darkGreen, borderRadius: 18,
    padding: 22, alignItems: 'center', marginBottom: 15
  },
  moduleCategoryIcon: { fontSize: 48, marginBottom: 12 },
  moduleCategoryTitle: {
    color: C.white, fontSize: 22,
    fontWeight: '900', textAlign: 'center'
  },
  moduleCategoryDescription: {
    color: '#C1E2DC', fontSize: 12,
    lineHeight: 19, textAlign: 'center', marginTop: 10
  },
  moduleCategoryName: {
    color: C.green, fontSize: 18,
    fontWeight: '900', marginTop: 7, marginBottom: 5
  },
  emptyCategory: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 16,
    padding: 22, alignItems: 'center', marginTop: 5
  },
  emptyCategoryIcon: { fontSize: 38, marginBottom: 12 },
  emptyCategoryTitle: {
    color: C.white, fontSize: 16,
    fontWeight: '900', textAlign: 'center'
  },
  emptyCategoryText: {
    color: C.muted, fontSize: 12,
    lineHeight: 19, textAlign: 'center', marginTop: 10
  },

  fieldLabel: {
    color: C.white, fontWeight: '700',
    fontSize: 12, marginTop: 13, marginBottom: 7
  },
  input: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, color: C.white,
    borderRadius: 12, padding: 14, fontSize: 13
  },
  multiline: { minHeight: 100, textAlignVertical: 'top' },

  notice: {
    backgroundColor: '#24333E',
    padding: 13, borderRadius: 12, marginTop: 15
  },
  noticeText: { color: C.muted, fontSize: 11, lineHeight: 17 },
  empty: { color: C.muted, textAlign: 'center', padding: 30 },

  profileBox: {
    alignItems: 'center', padding: 25,
    backgroundColor: C.card, borderRadius: 18, marginBottom: 18
  },
  profileAvatar: { fontSize: 45, marginBottom: 12 },
  avatarPicker: { alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  avatarImage: { width: 104, height: 104, borderRadius: 52, borderWidth: 3, borderColor: C.green },
  avatarPickerText: { color: C.green, fontSize: 13, fontWeight: 'bold', marginTop: 9 },

  bottomNav: {
    backgroundColor: '#17232C', borderTopWidth: 1,
    borderTopColor: C.border, height: 68,
    flexDirection: 'row', justifyContent: 'space-around',
    alignItems: 'center'
  },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  navIcon: { color: '#83939E', fontSize: 23 },
  navLabel: { color: '#83939E', fontSize: 9, marginTop: 3 },
  navActive: { color: C.green },

  adsHeading: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 10
  },
  seeAll: { color: C.green, fontSize: 12, fontWeight: '800' },
  adBanner: {
    borderRadius: 19, padding: 19,
    marginBottom: 15, overflow: 'hidden'
  },
  adTopRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center'
  },
  adLabel: {
    color: '#8DE9DC', fontSize: 10,
    fontWeight: '900', letterSpacing: 1
  },
  adFormat: { color: C.white, fontSize: 10, opacity: 0.8 },
  adIcon: { fontSize: 38, marginTop: 17 },
  adTitle: {
    color: C.white, fontSize: 21,
    fontWeight: '900', marginTop: 10
  },
  adDescription: {
    color: '#E0E9EC', fontSize: 12,
    lineHeight: 18, marginTop: 7
  },
  adAdvertiser: { color: '#C2D8D5', fontSize: 10, marginTop: 10 },
  adButton: {
    backgroundColor: C.green, padding: 12,
    borderRadius: 10, alignSelf: 'flex-start', marginTop: 15
  },
  adButtonText: { color: C.bg, fontSize: 12, fontWeight: '900' },
  adDots: {
    flexDirection: 'row', justifyContent: 'center',
    gap: 7, marginTop: 17
  },
  adDot: {
    width: 7, height: 7, borderRadius: 5,
    backgroundColor: '#78908C'
  },
  adDotActive: { width: 20, backgroundColor: C.green },
  adMedia: {
    width: '100%', height: 190,
    borderRadius: 12, marginTop: 15, backgroundColor: '#0B1218'
  },
  adMediaCompact: {
    width: '100%', height: 150,
    borderRadius: 10, marginTop: 12, backgroundColor: '#0B1218'
  },

  adsIntro: {
    backgroundColor: C.darkGreen, padding: 22,
    borderRadius: 18, alignItems: 'center', marginBottom: 15
  },
  adsIntroIcon: { fontSize: 45 },
  adsIntroTitle: {
    color: C.white, fontSize: 22,
    fontWeight: '900', marginTop: 12
  },
  adsIntroText: {
    color: '#C1E2DC', fontSize: 12,
    textAlign: 'center', lineHeight: 19, marginTop: 10
  },

  stepRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.card, borderRadius: 12,
    padding: 13, marginBottom: 8, gap: 12
  },
  stepNumber: {
    backgroundColor: C.darkGreen, color: C.green,
    width: 28, height: 28, borderRadius: 14,
    textAlign: 'center', textAlignVertical: 'center',
    fontWeight: '900'
  },
  stepText: { color: C.white, fontSize: 12, flex: 1 },

  planCard: {
    backgroundColor: C.card, borderColor: C.border,
    borderWidth: 1, borderRadius: 14, padding: 15,
    flexDirection: 'row', alignItems: 'center',
    marginBottom: 9, gap: 10
  },
  planSelected: { borderColor: C.green, backgroundColor: '#193B3A' },
  planName: { color: C.white, fontSize: 15, fontWeight: '900' },
  planDescription: { color: C.muted, fontSize: 11, marginTop: 4 },
  planDays: { color: C.green, fontSize: 11, marginTop: 5 },
  planPrice: { color: C.green, fontSize: 16, fontWeight: '900' },
  planCheck: { color: C.green, fontSize: 20 },

  mediaPickerButton: {
    backgroundColor: '#193B3A', borderWidth: 1,
    borderColor: C.green, borderRadius: 13,
    padding: 17, alignItems: 'center', marginTop: 8
  },
  mediaPickerText: { color: C.green, fontSize: 13, fontWeight: '900' },
  mediaPreviewBox: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.green, borderRadius: 15,
    padding: 12, marginTop: 15
  },
  previewTitle: {
    color: C.white, fontSize: 13,
    fontWeight: '900', marginBottom: 10
  },
  mediaPreview: {
    width: '100%', height: 220,
    borderRadius: 10, backgroundColor: '#0B1218'
  },
  fileName: { color: C.muted, fontSize: 10, marginTop: 10 },
  removeMediaButton: {
    backgroundColor: '#542C34', padding: 11,
    borderRadius: 9, alignItems: 'center', marginTop: 12
  },
  removeMediaText: { color: '#FFB7C0', fontWeight: '800', fontSize: 11 },

  myAdCard: {
    backgroundColor: C.card, borderColor: C.border,
    borderWidth: 1, borderRadius: 14,
    padding: 15, marginBottom: 10
  },
  myAdTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  adIconSmall: { fontSize: 30 },
  myAdPlan: { color: C.white, fontSize: 11, marginTop: 12 },
  myAdStatus: { color: C.gold, fontSize: 11, marginTop: 6 },

  adminWarning: {
    backgroundColor: '#493A28', borderRadius: 14,
    padding: 15, marginBottom: 15,
    borderWidth: 1, borderColor: C.gold
  },
  adminWarningTitle: {
    color: C.gold, fontSize: 14,
    fontWeight: '900', marginBottom: 8
  },
  adminGrid: {
    flexDirection: 'row', flexWrap: 'wrap',
    gap: 10, marginBottom: 15
  },
  adminStat: {
    width: '48%', flexGrow: 1,
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 14, padding: 16
  },
  adminNumber: { color: C.green, fontSize: 27, fontWeight: '900' },
  adminLabel: { color: C.muted, fontSize: 11, marginTop: 5 },
  adminMenuCard: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 14,
    padding: 15, flexDirection: 'row',
    alignItems: 'center', gap: 13, marginBottom: 9
  },
  adminMenuIcon: { fontSize: 27 },
  adminAdCard: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 15,
    padding: 15, marginBottom: 12
  },
  adminActions: {
    flexDirection: 'row', flexWrap: 'wrap',
    gap: 7, marginTop: 14
  },
  adminApprove: { backgroundColor: '#176B50', padding: 10, borderRadius: 9 },
  adminReject: { backgroundColor: '#8B3038', padding: 10, borderRadius: 9 },
  adminSuspend: { backgroundColor: '#67532B', padding: 10, borderRadius: 9 },
  adminActionText: { color: C.white, fontSize: 10, fontWeight: '900' },

  subscriptionCard: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 17,
    padding: 18, marginBottom: 13
  },
  subscriptionAudience: { color: C.green, fontSize: 11, fontWeight: '800' },
  subscriptionName: {
    color: C.white, fontSize: 20,
    fontWeight: '900', marginTop: 7
  },
  subscriptionPriceRow: {
    flexDirection: 'row', alignItems: 'baseline', marginVertical: 12
  },
  subscriptionPrice: {
    color: C.green, fontSize: 26, fontWeight: '900'
  },
  subscriptionPeriod: { color: C.muted, fontSize: 12, marginLeft: 5 },
  subscriptionFeature: { color: C.white, fontSize: 12, marginVertical: 5 },

  checkoutCard: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.green, borderRadius: 17,
    padding: 18, marginBottom: 16
  },
  checkoutEyebrow: {
    color: C.green, fontSize: 10,
    fontWeight: '900', letterSpacing: 1
  },
  checkoutName: {
    color: C.white, fontSize: 21,
    fontWeight: '900', marginTop: 12
  },
  checkoutDescription: { color: C.muted, fontSize: 12, marginTop: 7 },
  checkoutDivider: { height: 1, backgroundColor: C.border, marginVertical: 15 },
  checkoutTotalLabel: { color: C.muted, fontSize: 11 },
  checkoutTotal: {
    color: C.green, fontSize: 27,
    fontWeight: '900', marginTop: 5
  },
  paymentMethodCard: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 14,
    padding: 15, flexDirection: 'row',
    alignItems: 'center', gap: 12, marginBottom: 10
  },
  paymentMethodSelected: {
    borderColor: C.green, backgroundColor: C.darkGreen
  },
  paymentMethodIcon: { fontSize: 27 },
  paymentWarning: {
    backgroundColor: '#493A28', borderWidth: 1,
    borderColor: C.gold, borderRadius: 14,
    padding: 15, marginTop: 12
  },
  paymentWarningTitle: {
    color: C.gold, fontWeight: '900',
    fontSize: 13, marginBottom: 8
  },

  orderCard: {
    backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 15,
    padding: 15, marginBottom: 12
  },
  orderTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  orderIcon: { fontSize: 28 },
  orderPrice: {
    color: C.green, fontSize: 20,
    fontWeight: '900', marginTop: 12
  },
  orderInfo: { color: C.muted, fontSize: 10, marginTop: 6 },
  orderStatus: {
    color: C.gold, fontSize: 11,
    fontWeight: '900', marginTop: 10
  },

  // Novos estilos da área de imóveis.
  propertyShortcut: {
    backgroundColor: C.darkGreen,
    borderWidth: 1,
    borderColor: C.green,
    borderRadius: 15,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 18
  },
  propertyShortcutIcon: { fontSize: 32 },
  propertyShortcutTitle: {
    color: C.white, fontSize: 14, fontWeight: '900'
  },
  propertyShortcutText: {
    color: '#C1E2DC', fontSize: 11,
    lineHeight: 16, marginTop: 5
  },
  propertyIntro: {
    backgroundColor: C.darkGreen,
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    marginBottom: 15
  },
  propertyIntroIcon: { fontSize: 42 },
  propertyIntroTitle: {
    color: C.white, fontSize: 19,
    fontWeight: '900', marginTop: 8
  },
  propertyIntroText: {
    color: '#C1E2DC', fontSize: 12,
    textAlign: 'center', lineHeight: 18, marginTop: 7
  },
  propertyPurposeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 15
  },
  propertyPurposeCard: {
    width: '31%',
    minHeight: 105,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 9
  },
  propertyPurposeIcon: { fontSize: 27, marginBottom: 8 },
  propertyPurposeText: {
    color: C.white, fontSize: 11,
    fontWeight: '800', textAlign: 'center'
  },
  propertyPurposeOption: {
    width: '31%',
    minHeight: 83,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8
  },
  propertyPurposeSelected: {
    borderColor: C.green,
    backgroundColor: C.darkGreen
  },
  propertyPurposeOptionIcon: { fontSize: 22, marginBottom: 5 },
  propertyPurposeOptionText: {
    color: C.white, fontSize: 11,
    fontWeight: '800'
  },
  propertyCheck: {
    color: C.green, fontWeight: '900',
    position: 'absolute', top: 5, right: 8
  },
  propertyTag: {
    backgroundColor: C.darkGreen,
    borderWidth: 1,
    borderColor: C.green,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 10
  },
  propertyTagText: {
    color: C.green, fontSize: 10, fontWeight: '900'
  },
  propertyDetailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 9,
    marginBottom: 15
  },
  propertyDetailItem: {
    width: '31%',
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 13,
    padding: 12,
    alignItems: 'center'
  },
  propertyDetailIcon: { fontSize: 22 },
  propertyDetailValue: {
    color: C.green, fontSize: 17,
    fontWeight: '900', marginTop: 5
  },
  propertyDetailLabel: {
    color: C.muted, fontSize: 10,
    textAlign: 'center', marginTop: 3
  }
});
