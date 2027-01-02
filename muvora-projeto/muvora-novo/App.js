import React, { useState, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  View, Text, TextInput, ScrollView, Pressable,
  StyleSheet, SafeAreaView, StatusBar, Alert, Image, Linking, Platform, BackHandler, useWindowDimensions
} from 'react-native';

import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Location from 'expo-location';
import { VideoView, useVideoPlayer } from 'expo-video';
import { supabase } from './Supabase.js';
import BusinessBooking from './BusinessBooking';

const PASSWORD_RECOVERY_STORAGE_KEY = 'muvora_password_recovery_state_v1';
const MARKETPLACE_PAGE_SIZE = 20;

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

function normalizeComparisonText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function normalizeComparisonState(value) {
  const state = normalizeComparisonText(value);
  const aliases = {
    acre: 'ac', alagoas: 'al', amapa: 'ap', amazonas: 'am',
    bahia: 'ba', ceara: 'ce', 'distrito federal': 'df',
    'espirito santo': 'es', goias: 'go', maranhao: 'ma',
    'mato grosso': 'mt', 'mato grosso do sul': 'ms',
    'minas gerais': 'mg', para: 'pa', paraiba: 'pb',
    parana: 'pr', pernambuco: 'pe', piaui: 'pi',
    'rio de janeiro': 'rj', 'rio grande do norte': 'rn',
    'rio grande do sul': 'rs', rondonia: 'ro', roraima: 'rr',
    'santa catarina': 'sc', 'sao paulo': 'sp', sergipe: 'se',
    tocantins: 'to'
  };
  return aliases[state] || state;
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
      contentFit="cover"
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

const businessTypes = [
  'Barbearia', 'Salão de beleza', 'Clínica', 'Estética',
  'Manicure e pedicure', 'Oficina mecânica', 'Lavagem automotiva',
  'Academia', 'Restaurante', 'Loja', 'Prestador de serviços', 'Outro'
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

// Campos adicionais exibidos conforme a categoria e a subcategoria do anúncio.
// Os valores são gravados no JSONB property_details, sem exigir novas colunas.
// MUVORA: rebuild de produção para republicar detalhes dinâmicos
function getMarketplaceDetailFields(category, subcategory) {
  const common = [
    { key: 'brand', label: 'Marca', placeholder: 'Ex.: Apple, Samsung, LG' },
    { key: 'model', label: 'Modelo', placeholder: 'Informe o modelo' },
    { key: 'defectType', label: 'Defeitos ou problemas', placeholder: 'Descreva os defeitos. Se não houver, deixe em branco.', multiline: true },
    { key: 'accessories', label: 'Acessórios inclusos', placeholder: 'Ex.: carregador, caixa, controle' }
  ];
  if (category === 'Eletrônicos') {
    if (subcategory === 'Celulares') return [
      ...common.slice(0, 2),
      { key: 'batteryHealth', label: 'Saúde da bateria (%)', placeholder: 'Ex.: 87', numeric: true },
      { key: 'storage', label: 'Armazenamento', placeholder: 'Ex.: 128 GB' },
      { key: 'screenCondition', label: 'Condição da tela', placeholder: 'Ex.: sem riscos, trincada, com manchas' },
      { key: 'bodyCondition', label: 'Condição da carcaça', placeholder: 'Ex.: conservada, com marcas de uso' },
      common[2], common[3],
      { key: 'warranty', label: 'Garantia', placeholder: 'Ex.: 3 meses, sem garantia' }
    ];
    if (['Notebooks', 'Computadores', 'Tablets'].includes(subcategory)) return [
      ...common.slice(0, 2),
      { key: 'processor', label: 'Processador', placeholder: 'Ex.: Intel Core i5' },
      { key: 'memory', label: 'Memória RAM', placeholder: 'Ex.: 16 GB' },
      { key: 'storage', label: 'Armazenamento', placeholder: 'Ex.: SSD 512 GB' },
      { key: 'batteryHealth', label: 'Estado da bateria', placeholder: 'Ex.: dura aproximadamente 4 horas' },
      common[2], common[3]
    ];
    return [...common.slice(0, 2),
      { key: 'sizeOrCapacity', label: 'Tamanho ou capacidade', placeholder: 'Informe o tamanho/capacidade' },
      { key: 'voltage', label: 'Voltagem', placeholder: 'Ex.: 110 V, 220 V, bivolt' },
      common[2], common[3]
    ];
  }
  if (category === 'Casa e móveis') return [
    { key: 'material', label: 'Material', placeholder: 'Ex.: madeira, MDF, couro' },
    { key: 'dimensions', label: 'Dimensões', placeholder: 'Ex.: 2,00 m x 0,90 m' },
    { key: 'color', label: 'Cor', placeholder: 'Informe a cor' },
    { key: 'capacity', label: 'Capacidade / quantidade de lugares', placeholder: 'Ex.: 3 lugares, 6 pessoas' },
    common[2], common[3]
  ];
  if (category === 'Moda e acessórios') return [
    { key: 'size', label: 'Tamanho', placeholder: 'Ex.: M, G, 40, 42' },
    { key: 'brand', label: 'Marca', placeholder: 'Informe a marca' },
    { key: 'color', label: 'Cor', placeholder: 'Informe a cor' },
    { key: 'material', label: 'Material', placeholder: 'Informe o material' },
    { key: 'defectType', label: 'Defeitos ou sinais de uso', placeholder: 'Descreva, se houver.', multiline: true }
  ];
  if (category === 'Veículos e peças') return [
    ...common.slice(0, 2),
    { key: 'year', label: 'Ano', placeholder: 'Ex.: 2022', numeric: true },
    { key: 'mileage', label: 'Quilometragem', placeholder: 'Ex.: 45.000 km' },
    { key: 'fuel', label: 'Combustível', placeholder: 'Ex.: Flex, gasolina, diesel' },
    { key: 'transmission', label: 'Câmbio', placeholder: 'Ex.: manual, automático' },
    { key: 'engine', label: 'Motor', placeholder: 'Ex.: 1.0, 2.0' },
    { key: 'documentation', label: 'Documentação', placeholder: 'Ex.: em dia, possui débitos' },
    common[2]
  ];
  if (category === 'Esportes e lazer') return [
    { key: 'brand', label: 'Marca', placeholder: 'Informe a marca' },
    { key: 'size', label: 'Tamanho', placeholder: 'Informe o tamanho' },
    { key: 'material', label: 'Material', placeholder: 'Informe o material' },
    { key: 'usageTime', label: 'Tempo de uso', placeholder: 'Ex.: 6 meses' },
    common[2], common[3]
  ];
  if (category === 'Beleza e cuidados') return [
    { key: 'brand', label: 'Marca', placeholder: 'Informe a marca' },
    { key: 'volume', label: 'Volume / quantidade', placeholder: 'Ex.: 100 ml' },
    { key: 'expiryDate', label: 'Validade', placeholder: 'Ex.: 10/2027' },
    { key: 'sealed', label: 'Produto lacrado?', placeholder: 'Ex.: sim ou não' }
  ];
  if (category === 'Bebês e crianças') return [
    { key: 'ageRange', label: 'Idade indicada', placeholder: 'Ex.: 0 a 6 meses' },
    { key: 'size', label: 'Tamanho', placeholder: 'Informe o tamanho' },
    { key: 'material', label: 'Material', placeholder: 'Informe o material' },
    { key: 'dimensions', label: 'Dimensões', placeholder: 'Informe as medidas' },
    common[2]
  ];
  if (category === 'Agro e ferramentas') return [
    ...common.slice(0, 2),
    { key: 'year', label: 'Ano de fabricação', placeholder: 'Ex.: 2021', numeric: true },
    { key: 'hoursUsed', label: 'Horas de uso', placeholder: 'Ex.: 850 horas' },
    { key: 'capacity', label: 'Capacidade', placeholder: 'Informe a capacidade' },
    common[2], common[3]
  ];
  if (category === 'Pets') return [
    { key: 'species', label: 'Espécie', placeholder: 'Ex.: cão, gato' },
    { key: 'breed', label: 'Raça', placeholder: 'Informe a raça' },
    { key: 'age', label: 'Idade', placeholder: 'Ex.: 2 anos' },
    { key: 'otherInfo', label: 'Informações importantes', placeholder: 'Descreva características e cuidados relevantes.', multiline: true }
  ];
  return [
    ...common.slice(0, 2),
    { key: 'dimensions', label: 'Dimensões / especificações', placeholder: 'Informe medidas ou especificações' },
    common[2], common[3]
  ];
}

// O Marketplace começa vazio e exibe somente anúncios reais carregados do banco.
const initialProducts = [];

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
const [publicBookingSlug, setPublicBookingSlug] = useState('');
const [authLoading, setAuthLoading] = useState(true);
const [authMode, setAuthMode] = useState('login');
const [authEmail, setAuthEmail] = useState('');
const [authPassword, setAuthPassword] = useState('');
const [passkeys, setPasskeys] = useState([]);
const [passkeysLoading, setPasskeysLoading] = useState(false);
const [passkeyBusy, setPasskeyBusy] = useState(false);
const [patternLocked, setPatternLocked] = useState(false);
const [patternDots, setPatternDots] = useState([]);
const [patternSetupStage, setPatternSetupStage] = useState('');
const [patternFirst, setPatternFirst] = useState('');
const [patternMessage, setPatternMessage] = useState('');
const [authName, setAuthName] = useState('');
const [profileData, setProfileData] = useState({ full_name: '', phone: '', avatar_url: '' });
const [profileLoading, setProfileLoading] = useState(false);
const [profileSaving, setProfileSaving] = useState(false);
const [profilePhotoUploading, setProfilePhotoUploading] = useState(false);
const [authNewPassword, setAuthNewPassword] = useState('');
const [authConfirmPassword, setAuthConfirmPassword] = useState('');
const [authFeedback, setAuthFeedback] = useState(null);
// Evita que o retorno do OAuth do Google seja interpretado como recuperação de senha.
const googleOAuthPending = useRef(false);
const passwordRecoveryPending = useRef(false);
const passwordRecoveryCompleted = useRef(false);
const initialRecoveryCheckPending = useRef(true);
const googleOAuthTimeout = useRef(null);
const clearGoogleOAuthPending = () => {
  googleOAuthPending.current = false;
  if (googleOAuthTimeout.current) clearTimeout(googleOAuthTimeout.current);
  googleOAuthTimeout.current = null;
};
// RETORNO OAUTH WEB GOOGLE E RECUPERAÇÃO DE SENHA - TROCAR CODE PKCE
useEffect(() => {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;

  const callbackUrl = new URL(window.location.href);
  const hashParams = new URLSearchParams(callbackUrl.hash.replace(/^#/, ''));
  const recoveryType = callbackUrl.searchParams.get('type') || hashParams.get('type');
  const oauthError = callbackUrl.searchParams.get('error_description') ||
    callbackUrl.searchParams.get('error') ||
    hashParams.get('error_description') ||
    hashParams.get('error');
  const code = callbackUrl.searchParams.get('code') || hashParams.get('code');
  const accessToken = hashParams.get('access_token');
  const refreshToken = hashParams.get('refresh_token');

  let active = true;

  // Mesmo fluxo validado no Android: marcar a recuperação ANTES de criar a sessão,
  // para o evento SIGNED_IN não mandar o usuário de volta para Início/Login.
  if (recoveryType === 'recovery') {
    passwordRecoveryPending.current = true;
    passwordRecoveryCompleted.current = false;
    setPatternLocked(false);
    setAuthFeedback(null);
    setAuthNewPassword('');
    setAuthConfirmPassword('');
    setPage('resetPassword');

    const finishRecovery = async () => {
      try {
        setAuthLoading(true);
        if (oauthError) throw new Error(oauthError);

        await AsyncStorage.setItem(PASSWORD_RECOVERY_STORAGE_KEY, 'pending');
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        } else if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken
          });
          if (error) throw error;
        } else {
          throw new Error('O link de recuperação não trouxe uma sessão válida. Solicite um novo e-mail.');
        }

        if (!active) return;
        setPage('resetPassword');

        // Remove o código de uso único e os parâmetros de recuperação do endereço.
        callbackUrl.searchParams.delete('code');
        callbackUrl.searchParams.delete('type');
        callbackUrl.searchParams.delete('token_hash');
        callbackUrl.searchParams.delete('error');
        callbackUrl.searchParams.delete('error_description');
        window.history.replaceState(
          {}, document.title,
          callbackUrl.pathname + callbackUrl.search
        );
      } catch (error) {
        if (active) {
          console.log('Erro no retorno de recuperação de senha:', error?.message);
          setPage('resetPassword');
          setAuthFeedback({
            type: 'error',
            title: 'Não foi possível abrir a recuperação',
            message: error?.message || 'Solicite um novo e-mail de recuperação e tente novamente.'
          });
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    };

    finishRecovery();
    return () => { active = false; };
  }

  // Fluxo normal do login Google na web.
  if (!code && !oauthError) return;

  const finishOAuth = async () => {
    try {
      setAuthLoading(true);
      if (oauthError) throw new Error(oauthError);

      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) throw error;
      clearGoogleOAuthPending();

      callbackUrl.searchParams.delete('code');
      callbackUrl.searchParams.delete('state');
      window.history.replaceState(
        {},
        document.title,
        callbackUrl.pathname + callbackUrl.search + callbackUrl.hash
      );
    } catch (error) {
      if (active) {
        console.log('Erro no retorno OAuth do Google:', error?.message);
        Alert.alert(
          'Não foi possível concluir o login',
          error?.message || 'O Google autorizou a conta, mas o retorno ao MUVORA falhou. Tente novamente.'
        );
      }
    } finally {
      if (active) setAuthLoading(false);
    }
  };

  finishOAuth();
  return () => { active = false; };
}, []);

// VERIFICAR SESSÃO E MONITORAR LOGIN (EVITA CONDIÇÃO DE CORRIDA)
useEffect(() => {
  let mounted = true;
  let authEventReceived = false;

  const applyInitialPatternLock = (sessionUser) => {
    if (!sessionUser || Platform.OS !== 'web' || typeof localStorage === 'undefined') {
      setPatternLocked(false);
      return;
    }
    try {
      const savedPattern = JSON.parse(localStorage.getItem('muvora_pattern_v1') || 'null');
      setPatternLocked(savedPattern?.userId === sessionUser.id);
    } catch (e) {
      console.log('Não foi possível ler o padrão local:', e?.message);
      setPatternLocked(false);
    }
  };

  const {
    data: { subscription }
  } = supabase.auth.onAuthStateChange((event, session) => {
    if (!mounted) return;
    authEventReceived = true;
    const sessionUser = session?.user ?? null;
    // Sessão de recuperação é temporária: nunca representa acesso autenticado ao app.
    setAuthUser(passwordRecoveryPending.current || event === 'PASSWORD_RECOVERY' ? null : sessionUser);

    if (event === 'INITIAL_SESSION') {
      // Recuperação pendente precisa sobreviver ao fechamento/reabertura do APK.
      AsyncStorage.getItem(PASSWORD_RECOVERY_STORAGE_KEY).then(async recoveryState => {
        if (!mounted) return;
        if (recoveryState === 'pending' && sessionUser) {
          passwordRecoveryPending.current = true;
          setAuthUser(null);
          passwordRecoveryCompleted.current = false;
          setPatternLocked(false);
          setPage('resetPassword');
        } else {
          passwordRecoveryPending.current = false;
          passwordRecoveryCompleted.current = false;
          if (recoveryState) {
            await AsyncStorage.removeItem(PASSWORD_RECOVERY_STORAGE_KEY).catch(() => {});
          }
          applyInitialPatternLock(sessionUser);
        }
        initialRecoveryCheckPending.current = false;
        setAuthLoading(false);
      }).catch(error => {
        console.log('Não foi possível verificar o estado da recuperação:', error?.message);
        if (mounted) {
          // Se não for possível validar o estado local, não concede acesso a uma sessão já aberta.
          if (sessionUser) {
            setAuthUser(null);
            supabase.auth.signOut({ scope: 'local' }).catch(() => {});
          }
          initialRecoveryCheckPending.current = false;
          setAuthLoading(false);
        }
      });
      return;
    } else if (event === 'PASSWORD_RECOVERY') {
      passwordRecoveryPending.current = true;
      passwordRecoveryCompleted.current = false;
      AsyncStorage.setItem(PASSWORD_RECOVERY_STORAGE_KEY, 'pending').catch(error =>
        console.log('Não foi possível persistir a recuperação pendente:', error?.message)
      );
      setPatternLocked(false);
      setPage('resetPassword');
    } else if (event === 'SIGNED_IN') {
      setPatternLocked(false);
      // A troca do código de recuperação também autentica a sessão.
      // Não redirecionar para a tela inicial durante esse fluxo.
      if (!passwordRecoveryPending.current) {
        setPage('home');
        setActiveTab('Início');
      }
    } else if (!sessionUser) {
      setPatternLocked(false);
    }

    if (!initialRecoveryCheckPending.current) setAuthLoading(false);
  });

  async function checkSession() {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;

      // Não deixa uma leitura antiga de sessão sobrescrever um login que acabou de ocorrer.
      if (mounted && !authEventReceived) {
        const sessionUser = data.session?.user ?? null;
        setAuthUser(sessionUser);
        applyInitialPatternLock(sessionUser);
      }
    } catch (error) {
      console.log('Erro ao verificar sessão:', error.message);
    } finally {
      if (mounted && !authEventReceived) setAuthLoading(false);
    }
  }

  checkSession();

  return () => {
    mounted = false;
    subscription.unsubscribe();
  };
}, []);

// RETORNO DE LOGIN GOOGLE E RECUPERAÇÃO DE SENHA NO ANDROID
useEffect(() => {
  const completeNativeAuth = async (incomingUrl) => {
    if (!incomingUrl || !incomingUrl.startsWith('muvora://google-auth')) return;
    try {
      const query = incomingUrl.includes('?') ? incomingUrl.split('?')[1].split('#')[0] : '';
      const fragment = incomingUrl.includes('#') ? incomingUrl.split('#')[1] : '';
      const params = new URLSearchParams([query, fragment].filter(Boolean).join('&'));
      const type = params.get('type');
      const code = params.get('code');
      const accessToken = params.get('access_token');
      const refreshToken = params.get('refresh_token');

      // O Supabase retorna ao mesmo deep link com type=recovery.
      // Marcar o fluxo antes de trocar o código evita o redirecionamento para Início.
      if (type === 'recovery') {
        passwordRecoveryPending.current = true;
        passwordRecoveryCompleted.current = false;
        setPatternLocked(false);
        setAuthFeedback(null);
        setAuthNewPassword('');
        setAuthConfirmPassword('');
        setPage('resetPassword');

        await AsyncStorage.setItem(PASSWORD_RECOVERY_STORAGE_KEY, 'pending');
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        } else if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken
          });
          if (error) throw error;
        } else {
          throw new Error('O link de recuperação não trouxe uma sessão válida. Solicite um novo e-mail.');
        }

        setPage('resetPassword');
        Alert.alert('Recuperação de senha', 'Agora crie uma nova senha para sua conta MUVORA.');
        return;
      }

      // Fluxo normal do login Google no Android.
      if (!accessToken || !refreshToken) {
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
          clearGoogleOAuthPending();
          return;
        }
        throw new Error('O Google não retornou uma sessão válida. Tente novamente.');
      }
      const { error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken
      });
      if (error) throw error;
      clearGoogleOAuthPending();
    } catch (error) {
      clearGoogleOAuthPending();
      Alert.alert(
        'Não foi possível concluir a autenticação',
        error?.message || 'Abra novamente o link e tente outra vez.'
      );
    }
  };

  Linking.getInitialURL().then(completeNativeAuth).catch(() => {});
  const subscription = Linking.addEventListener('url', ({ url }) => completeNativeAuth(url));
  return () => subscription.remove();
}, []);

// Detectar links públicos /agendar/slug sem exigir autenticação
useEffect(() => {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  const match = window.location.pathname.match(/\/agendar\/([^/]+)/i);
  if (match?.[1]) setPublicBookingSlug(decodeURIComponent(match[1]).toLowerCase());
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
      password: authPassword,
    });

    if (error) throw error;

    setPatternLocked(false);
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

// ENTRAR / CADASTRAR COM GOOGLE
async function handleGoogleLogin() {
  try {
    setAuthLoading(true);
    googleOAuthPending.current = true;
    if (googleOAuthTimeout.current) clearTimeout(googleOAuthTimeout.current);
    // Se o usuário cancelar o Google, libera a recuperação de senha após 2 minutos.
    googleOAuthTimeout.current = setTimeout(clearGoogleOAuthPending, 120000);
    const isWeb = Platform.OS === 'web';
    const redirectTo = isWeb && typeof window !== 'undefined'
      ? window.location.origin + '/'
      : 'muvora://google-auth';
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: !isWeb, scopes: 'openid email profile', queryParams: { prompt: 'select_account' } }
    });
    if (error) throw error;
    if (!isWeb && data?.url) await Linking.openURL(data.url);
  } catch (error) {
    Alert.alert('Login com Google', error?.message || 'Não foi possível iniciar o acesso com Google.');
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
        },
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
    setAuthFeedback({ type: 'error', title: 'E-mail necessário', message: 'Informe seu e-mail para receber o link de recuperação.' });
    return;
  }

  try {
    setAuthLoading(true);
    setAuthFeedback(null);

    const { error } = await supabase.auth.resetPasswordForEmail(
      authEmail.trim().toLowerCase(),
      {
        redirectTo: Platform.OS === 'web' && typeof window !== 'undefined'
          ? window.location.origin + '/?type=recovery'
          : 'muvora://google-auth',
      }
    );

    if (error) throw error;

    setAuthFeedback({
      type: 'success',
      title: 'Solicitação recebida!',
      message: 'Se este e-mail estiver cadastrado, enviaremos um link para redefinir sua senha. Verifique sua caixa de entrada, Spam e Promoções.'
    });
  } catch (error) {
    setAuthFeedback({
      type: 'error',
      title: 'Não foi possível enviar',
      message: error?.message || 'Ocorreu um erro ao solicitar a recuperação. Tente novamente.'
    });
  } finally {
    setAuthLoading(false);
  }
}

// BIOMETRIA / PASSKEYS — DISPONÍVEL NA VERSÃO WEB HTTPS.
function supportsPasskeys() {
  return Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    !!window.isSecureContext &&
    !!window.PublicKeyCredential &&
    !!navigator.credentials;
}

async function loadPasskeys() {
  if (!authUser?.id) return;
  try {
    setPasskeysLoading(true);
    const { data, error } = await supabase.auth.passkey.list();
    if (error) throw error;
    setPasskeys(data || []);
  } catch (error) {
    console.log('Erro ao carregar passkeys:', error?.message);
    Alert.alert('Segurança', error?.message || 'Não foi possível carregar as biometrias cadastradas.');
  } finally {
    setPasskeysLoading(false);
  }
}

async function handlePasskeyLogin() {
  if (!supportsPasskeys()) {
    Alert.alert('Biometria indisponível', 'Abra a MUVORA em um navegador compatível e seguro (HTTPS) para usar a biometria.');
    return;
  }
  try {
    setAuthLoading(true);
    const { data, error } = await supabase.auth.signInWithPasskey();
    if (error) throw error;
    setAuthUser(data.user);
    setPage('home');
    setActiveTab('Início');
    Alert.alert('Bem-vindo!', 'Acesso à MUVORA realizado com sua passkey.');
  } catch (error) {
    Alert.alert('Não foi possível entrar com biometria', error?.message || 'Tente novamente ou entre com e-mail e senha.');
  } finally {
    setAuthLoading(false);
  }
}

async function handleRegisterPasskey() {
  if (!supportsPasskeys()) {
    Alert.alert('Biometria indisponível', 'Abra a MUVORA em um navegador compatível e seguro (HTTPS).');
    return;
  }
  try {
    setPasskeyBusy(true);
    const { data, error } = await supabase.auth.registerPasskey();
    if (error) throw error;
    Alert.alert('Biometria ativada!', 'A passkey foi cadastrada neste dispositivo.');
    await loadPasskeys();
  } catch (error) {
    Alert.alert('Não foi possível ativar', error?.message || 'Confirme sua conta e tente novamente.');
  } finally {
    setPasskeyBusy(false);
  }
}

// PADRÃO DE DESBLOQUEIO LOCAL (não substitui a autenticação da conta)
async function hashUnlockPattern(pattern, salt) {
  if (Platform.OS !== 'web' || !window?.crypto?.subtle) throw new Error('Este navegador não oferece armazenamento seguro para o padrão.');
  const bytes = new TextEncoder().encode(String(salt) + ':' + String(pattern));
  const digest = await window.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest)).map(v => v.toString(16).padStart(2, '0')).join('');
}

function selectPatternDot(index) {
  setPatternDots(current => current.includes(index) ? current : [...current, index]);
}

function selectPatternFromTouch(event) {
  const x = event?.locationX;
  const y = event?.locationY;
  if (typeof x !== 'number' || typeof y !== 'number') return;
  const col = Math.round((x - 42) / 84);
  const row = Math.round((y - 38) / 76);
  if (col < 0 || col > 2 || row < 0 || row > 2) return;
  const centerX = 42 + col * 84;
  const centerY = 38 + row * 76;
  if (Math.hypot(x - centerX, y - centerY) > 29) return;
  selectPatternDot(row * 3 + col);
}

async function saveUnlockPattern() {
  const value = patternDots.join('-');
  if (patternDots.length < 4) {
    setPatternMessage('Conecte pelo menos 4 pontos.');
    return;
  }
  if (patternSetupStage !== 'confirm') {
    setPatternFirst(value);
    setPatternSetupStage('confirm');
    setPatternDots([]);
    setPatternMessage('Desenhe o mesmo padrão novamente para confirmar.');
    return;
  }
  if (value !== patternFirst) {
    setPatternDots([]);
    setPatternFirst('');
    setPatternSetupStage('');
    setPatternMessage('Os padrões não coincidiram. Comece novamente.');
    return;
  }
  try {
    const saltBytes = new Uint8Array(16);
    window.crypto.getRandomValues(saltBytes);
    const salt = Array.from(saltBytes).map(v => v.toString(16).padStart(2, '0')).join('');
    const hash = await hashUnlockPattern(value, salt);
    localStorage.setItem('muvora_pattern_v1', JSON.stringify({ userId: authUser.id, salt, hash }));
    setPatternSetupStage('');
    setPatternFirst('');
    setPatternDots([]);
    setPatternMessage('Padrão ativado neste dispositivo.');
    Alert.alert('Padrão ativado', 'Na próxima abertura da MUVORA neste dispositivo, você poderá desbloquear com seu desenho.');
  } catch (error) {
    setPatternMessage(error?.message || 'Não foi possível ativar o padrão.');
  }
}

async function verifyUnlockPattern() {
  const value = patternDots.join('-');
  if (patternDots.length < 4) {
    setPatternMessage('Conecte pelo menos 4 pontos.');
    return;
  }
  try {
    const saved = JSON.parse(localStorage.getItem('muvora_pattern_v1') || 'null');
    if (!saved || saved.userId !== authUser?.id) throw new Error('Padrão não encontrado para esta conta.');
    const hash = await hashUnlockPattern(value, saved.salt);
    if (hash !== saved.hash) {
      setPatternDots([]);
      setPatternMessage('Padrão incorreto. Tente novamente.');
      return;
    }
    setPatternLocked(false);
    setPatternDots([]);
    setPatternMessage('');
    setPage('home');
    setActiveTab('Início');
  } catch (error) {
    setPatternDots([]);
    setPatternMessage(error?.message || 'Não foi possível validar o padrão.');
  }
}

function disableUnlockPattern() {
  try { localStorage.removeItem('muvora_pattern_v1'); } catch (e) {}
  setPatternSetupStage('');
  setPatternFirst('');
  setPatternDots([]);
  setPatternMessage('Padrão desativado neste dispositivo.');
}

function renderPatternGrid(onComplete, mode = 'setup') {
  return (
    <View style={{ width: 252, alignSelf: 'center', marginVertical: 14 }}>
      <View
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={event => selectPatternFromTouch(event.nativeEvent)}
        onResponderMove={event => selectPatternFromTouch(event.nativeEvent)}
        onResponderTerminationRequest={() => false}
        style={{ width: 252, height: 228, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'center' }}
      >
        {Array.from({ length: 9 }, (_, index) => (
          <View key={index} style={{ width: 84, height: 76, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: patternDots.includes(index) ? C.green : '#70808B', backgroundColor: patternDots.includes(index) ? C.green : C.card, alignItems: 'center', justifyContent: 'center' }}>
              {patternDots.includes(index) && <Text style={{ color: C.bg, fontSize: 11, fontWeight: '900' }}>{patternDots.indexOf(index) + 1}</Text>}
            </View>
          </View>
        ))}
      </View>
      <Pressable onPress={mode === 'unlock' ? verifyUnlockPattern : saveUnlockPattern} style={{ backgroundColor: C.green, padding: 13, borderRadius: 11, alignItems: 'center', marginTop: 8 }}>
        <Text style={{ color: C.bg, fontWeight: '900' }}>{mode === 'unlock' ? 'DESBLOQUEAR' : patternSetupStage === 'confirm' ? 'CONFIRMAR PADRÃO' : 'CONTINUAR'}</Text>
      </Pressable>
      <Pressable onPress={() => setPatternDots([])} style={{ padding: 10, alignItems: 'center' }}><Text style={{ color: C.muted }}>Limpar desenho</Text></Pressable>
    </View>
  );
}

function handleDeletePasskey(passkey) {
  Alert.alert('Remover acesso biométrico?', 'Este dispositivo deixará de poder entrar usando esta passkey.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Remover', style: 'destructive', onPress: async () => {
      try {
        setPasskeyBusy(true);
        const { error } = await supabase.auth.passkey.delete({ passkeyId: passkey.id });
        if (error) throw error;
        await loadPasskeys();
        Alert.alert('Passkey removida', 'O acesso biométrico foi removido desta conta.');
      } catch (error) {
        Alert.alert('Erro ao remover', error?.message || 'Não foi possível remover a passkey.');
      } finally {
        setPasskeyBusy(false);
      }
    }}
  ]);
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
  const [businessLogoBusy, setBusinessLogoBusy] = useState(false);
  const [page, setPage] = useState('home');
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminAuthorized, setAdminAuthorized] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [adminMetrics, setAdminMetrics] = useState({});
  const [adminFinancial, setAdminFinancial] = useState([]);
  const [adminOperations, setAdminOperations] = useState({});
  const [adminLastUpdated, setAdminLastUpdated] = useState(null);
  const [adminSection, setAdminSection] = useState('');
  const [adminRecords, setAdminRecords] = useState([]);
  const [adminSelectedTicketId, setAdminSelectedTicketId] = useState(null);
  const [adminSupportSearch, setAdminSupportSearch] = useState('');
  const [adminSupportMessages, setAdminSupportMessages] = useState([]);
  const [adminSupportMessagesLoading, setAdminSupportMessagesLoading] = useState(false);
  const [adminSupportMessagesError, setAdminSupportMessagesError] = useState('');
  const [adminSupportReplyDraft, setAdminSupportReplyDraft] = useState('');
  const [adminSupportReplySending, setAdminSupportReplySending] = useState(false);
  const [adminSectionLoading, setAdminSectionLoading] = useState(false);
  const [adminSectionError, setAdminSectionError] = useState('');
  const [adminActionLoadingId, setAdminActionLoadingId] = useState(null);
  const [adminPendingAction, setAdminPendingAction] = useState(null);
  const [adminStatusFilter, setAdminStatusFilter] = useState('all');
  const [adminOffset, setAdminOffset] = useState(0);
  const [adminHasMore, setAdminHasMore] = useState(false);
  useEffect(() => {
    if (authUser?.id) return;
    setAdminAuthorized(false);
    setAdminMetrics({});
    setAdminFinancial([]);
    setAdminOperations({});
    setAdminRecords([]);
    setAdminSelectedTicketId(null);
    setAdminSupportSearch('');
    setAdminSupportMessages([]);
    setAdminSupportMessagesError('');
    setAdminSupportReplyDraft('');
    setAdminSection('');
    if (page === 'admin') setPage('home');
  }, [authUser?.id, page]);

  // Se a pessoa abandonar a tela de redefinição sem salvar a senha,
  // cancelar automaticamente a sessão temporária de recuperação.
  useEffect(() => {
    if (page !== 'resetPassword' || !passwordRecoveryPending.current || passwordRecoveryCompleted.current) return;

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.history.pushState({ muvoraPasswordRecovery: true }, '', window.location.href);
      const onBack = () => { cancelPasswordRecoveryAutomatically(); };
      const onPageHide = () => {
        if (passwordRecoveryPending.current && !passwordRecoveryCompleted.current) {
          supabase.auth.signOut({ scope: 'local' }).catch(() => {});
        }
      };
      window.addEventListener('popstate', onBack);
      window.addEventListener('pagehide', onPageHide);
      return () => {
        window.removeEventListener('popstate', onBack);
        window.removeEventListener('pagehide', onPageHide);
      };
    }

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      cancelPasswordRecoveryAutomatically();
      return true;
    });
    return () => subscription.remove();
  }, [page]);

  const [activeTab, setActiveTab] = useState('Início');
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedModuleCategory, setSelectedModuleCategory] = useState('');
  const [myBusinesses, setMyBusinesses] = useState([]);
  const [selectedBusiness, setSelectedBusiness] = useState(null);
  const [businessSaving, setBusinessSaving] = useState(false);
  const [businessHoursFeedback, setBusinessHoursFeedback] = useState('');
  const [isGettingBusinessLocation, setIsGettingBusinessLocation] = useState(false);
  const [businessForm, setBusinessForm] = useState({
    business_type: 'Barbearia', name: '', contact_phone: '',
    street_address: '', address_number: '', neighborhood: '', postal_code: '',
    city: '', state: '', description: '', gps_latitude: null, gps_longitude: null
  });
  const [businessManagerLoading, setBusinessManagerLoading] = useState(false);
  const [businessStaff, setBusinessStaff] = useState([]);
  const [businessServices, setBusinessServices] = useState([]);
  const [businessHours, setBusinessHours] = useState([]);
  const [businessExceptions, setBusinessExceptions] = useState([]);
  const [businessInventory, setBusinessInventory] = useState([]);
  const [businessAppointments, setBusinessAppointments] = useState([]);
  const [businessScheduleBlocks, setBusinessScheduleBlocks] = useState([]);
  const [businessAgendaDate, setBusinessAgendaDate] = useState(() => {
    const now = new Date();
    return [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
  });
  const [businessAgendaDateInput, setBusinessAgendaDateInput] = useState(() => {
    const now = new Date();
    return String(now.getDate()).padStart(2,'0') + '/' + String(now.getMonth()+1).padStart(2,'0') + '/' + now.getFullYear();
  });
  const [businessAddressForm, setBusinessAddressForm] = useState({});
  const [businessStaffForm, setBusinessStaffForm] = useState({ full_name: '', role_title: '' });
  const [businessServiceForm, setBusinessServiceForm] = useState({ name: '', description: '', price: '', duration_minutes: '45' });
  const [businessExceptionForm, setBusinessExceptionForm] = useState({ exception_date: '', title: '', is_closed: true, opens_at: '09:00', closes_at: '18:00' });
  const [businessInventoryForm, setBusinessInventoryForm] = useState({ name: '', description: '', quantity: '0', unit: 'unidade', sale_price: '', low_stock_threshold: '0' });
  const [businessHoursDraft, setBusinessHoursDraft] = useState([
    { weekday: 0, label: 'Domingo', is_day_off: true, opens_at: '09:00', closes_at: '18:00', break_starts_at: '', break_ends_at: '' },
    { weekday: 1, label: 'Segunda-feira', is_day_off: false, opens_at: '09:00', closes_at: '18:00', break_starts_at: '12:00', break_ends_at: '13:00' },
    { weekday: 2, label: 'Terça-feira', is_day_off: false, opens_at: '09:00', closes_at: '18:00', break_starts_at: '12:00', break_ends_at: '13:00' },
    { weekday: 3, label: 'Quarta-feira', is_day_off: false, opens_at: '09:00', closes_at: '18:00', break_starts_at: '12:00', break_ends_at: '13:00' },
    { weekday: 4, label: 'Quinta-feira', is_day_off: false, opens_at: '09:00', closes_at: '18:00', break_starts_at: '12:00', break_ends_at: '13:00' },
    { weekday: 5, label: 'Sexta-feira', is_day_off: false, opens_at: '09:00', closes_at: '18:00', break_starts_at: '12:00', break_ends_at: '13:00' },
    { weekday: 6, label: 'Sábado', is_day_off: false, opens_at: '09:00', closes_at: '13:00', break_starts_at: '', break_ends_at: '' }
  ]);

  const [search, setSearch] = useState('');
  const [sellerType, setSellerType] = useState('Pessoa física');
  const [favorites, setFavorites] = useState([]);

  const [products, setProducts] = useState(initialProducts);
  const [marketplaceLoading, setMarketplaceLoading] = useState(false);
  const [marketplaceHasMore, setMarketplaceHasMore] = useState(true);
  const marketplaceOffsetRef = useRef(0);
  const marketplaceHasMoreRef = useRef(true);
  const marketplaceLoadingRef = useRef(false);
  const marketplaceGenerationRef = useRef(0);
  const [editingListing, setEditingListing] = useState(null);
  const [savingListing, setSavingListing] = useState(false);
  const [premiumListingIds, setPremiumListingIds] = useState([]);


  useEffect(() => {
    if (page !== 'businessDashboard' || !selectedBusiness?.id) return;
    const storeId = selectedBusiness.id;
    const refreshAgenda = async () => {
      const [appointments, blocks] = await Promise.all([
        supabase.from('business_appointments').select('*').eq('store_id', storeId).in('status', ['pending','confirmed']).gte('ends_at', new Date().toISOString()).order('starts_at').limit(200),
        supabase.from('business_schedule_blocks').select('*').eq('store_id', storeId).gte('ends_at', new Date().toISOString()).order('starts_at').limit(300)
      ]);
      if (!appointments.error) setBusinessAppointments(appointments.data || []);
      if (!blocks.error) setBusinessScheduleBlocks(blocks.data || []);
    };
    const channel = supabase.channel('business-agenda-' + storeId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'business_appointments', filter: 'store_id=eq.' + storeId }, refreshAgenda)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'business_schedule_blocks', filter: 'store_id=eq.' + storeId }, refreshAgenda)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [page, selectedBusiness?.id]);

  // Atualiza os destaques ao entrar em uma tela e periodicamente,
  // para que impulsionamentos feitos por outras contas apareçam sem reabrir o app.
  useEffect(() => {
    let active = true;
    let refreshing = false;

    async function loadPaidPromotions() {
      if (refreshing) return;
      refreshing = true;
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
        if (active) setPremiumListingIds(Array.from(new Set((data || []).map(item => String(item.listing_id)))));
      } catch (error) {
        // Mantém os destaques já carregados se houver uma falha temporária de rede.
        console.log('Não foi possível atualizar anúncios Premium:', error.message);
      } finally {
        refreshing = false;
      }
    }

    loadPaidPromotions();
    const refreshInterval = setInterval(loadPaidPromotions, 12000);

    return () => {
      active = false;
      clearInterval(refreshInterval);
    };
  }, [page]);

  // PAGINAÇÃO DO MARKETPLACE: busca anúncios em blocos de 20.
  async function loadMarketplacePage(reset = false) {
    if (!authUser?.id || marketplaceLoadingRef.current) return;
    if (!reset && !marketplaceHasMoreRef.current) return;

    if (reset) {
      marketplaceGenerationRef.current += 1;
      marketplaceOffsetRef.current = 0;
      marketplaceHasMoreRef.current = true;
      setMarketplaceHasMore(true);
    }

    const requestGeneration = marketplaceGenerationRef.current;
    const offset = reset ? 0 : marketplaceOffsetRef.current;
    marketplaceLoadingRef.current = true;
    setMarketplaceLoading(true);

    try {
      const { data, error } = await supabase
        .from('marketplace_listings_public')
        .select('id,user_id,seller_type,title,description,category,subcategory,price,images,condition,address,city,state,created_at,property_details')
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(offset, offset + MARKETPLACE_PAGE_SIZE - 1);

      if (error) throw error;
      if (requestGeneration !== marketplaceGenerationRef.current) return;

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
          productDetails: details.productDetails || {},
          address: {
            city: row.city || '',
            state: row.state || ''
          },
          addressStreet: '',
          addressNumber: '',
          addressZip: '',
          addressNeighborhood: '',
          addressCity: row.city || '',
          addressState: row.state || '',
          sellerWhatsApp: '',
          coordinates: null,
          userId: row.user_id,
          createdAt: row.created_at
        };
      });

      marketplaceOffsetRef.current = offset + savedProducts.length;
      marketplaceHasMoreRef.current = savedProducts.length === MARKETPLACE_PAGE_SIZE;
      setMarketplaceHasMore(marketplaceHasMoreRef.current);

      setProducts(old => {
        const incomingIds = new Set(savedProducts.map(item => String(item.id)));
        const existingIds = new Set(old.map(item => String(item.id)));
        const newItems = savedProducts.filter(item => !existingIds.has(String(item.id)));
        if (reset) {
          // Uma nova carga substitui a lista inteira: não preserva dados locais/demo
          // nem anúncios de uma sessão anterior.
          return savedProducts;
        }
        return [...old, ...newItems];
      });
    } catch (error) {
      if (requestGeneration === marketplaceGenerationRef.current) {
        console.error('Erro ao carregar anúncios:', error);
      }
    } finally {
      if (requestGeneration === marketplaceGenerationRef.current) {
        marketplaceLoadingRef.current = false;
        setMarketplaceLoading(false);
      }
    }
  }

  useEffect(() => {
    if (!authUser?.id) return;
    loadMarketplacePage(true);
    return () => {
      marketplaceGenerationRef.current += 1;
      marketplaceLoadingRef.current = false;
    };
  }, [authUser?.id]);


  const [selectedCategory, setSelectedCategory] = useState('Eletrônicos');
  const [selectedSubcategory, setSelectedSubcategory] = useState('Celulares');
  const [selectedFilter, setSelectedFilter] = useState('Todas');
  const [comparisonVisible, setComparisonVisible] = useState(false);
  const [comparisonSearch, setComparisonSearch] = useState('');
  const [comparisonCity, setComparisonCity] = useState('');
  const [comparisonState, setComparisonState] = useState('');
  const [comparisonCondition, setComparisonCondition] = useState('Novo');
  const [comparisonOffers, setComparisonOffers] = useState([]);
  const [comparisonExpanded, setComparisonExpanded] = useState(false);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [comparisonSearched, setComparisonSearched] = useState(false);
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
  const [productDetails, setProductDetails] = useState({});

  const [sellerWhatsApp, setSellerWhatsApp] = useState('');

  const [addressStreet, setAddressStreet] = useState('');
  const [addressNumber, setAddressNumber] = useState('');
  const [addressZip, setAddressZip] = useState('');
  const [addressNeighborhood, setAddressNeighborhood] = useState('');
  const [addressCity, setAddressCity] = useState('');
  const [addressState, setAddressState] = useState('');

  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [productCoordinates, setProductCoordinates] = useState(null);

  const [businessPromotions, setBusinessPromotions] = useState([]);
  const [promotionLoading, setPromotionLoading] = useState(false);
  const [promotionSaving, setPromotionSaving] = useState(false);
  const [promotionTitle, setPromotionTitle] = useState('');
  const [promotionDescription, setPromotionDescription] = useState('');
  const [promotionAdvertiser, setPromotionAdvertiser] = useState('');
  const [promotionCategory, setPromotionCategory] = useState('Alimentação');
  const [promotionOriginalPrice, setPromotionOriginalPrice] = useState('');
  const [promotionPrice, setPromotionPrice] = useState('');
  const [promotionWhatsApp, setPromotionWhatsApp] = useState('');
  const [promotionCity, setPromotionCity] = useState('');
  const [promotionState, setPromotionState] = useState('RO');
  const [promotionNeighborhood, setPromotionNeighborhood] = useState('');
  const [promotionScope, setPromotionScope] = useState('city');
  const [promotionRegion, setPromotionRegion] = useState('');
  const [promotionDuration, setPromotionDuration] = useState(2);
  const [promotionMedia, setPromotionMedia] = useState(null);
  const [selectedBusinessPromotion, setSelectedBusinessPromotion] = useState(null);
  const [offersCityFilter, setOffersCityFilter] = useState('');
  const [offersRegionFilter, setOffersRegionFilter] = useState('');
  const [offersCategoryFilter, setOffersCategoryFilter] = useState('Todas');

  const [ads, setAds] = useState(initialAds);

  useEffect(() => {
    if (!authUser?.id) return;
    let active = true;
    async function loadBusinessPromotions() {
      setPromotionLoading(true);
      try {
        const { data, error } = await supabase
          .from('business_promotions')
          .select('*')
          .order('created_at', { ascending: false });
        if (error) throw error;
        if (active) setBusinessPromotions(data || []);
      } catch (error) {
        console.log('Erro ao carregar MUVORA OFERTAS:', error.message);
        if (active) setBusinessPromotions([]);
      } finally {
        if (active) setPromotionLoading(false);
      }
    }
    loadBusinessPromotions();
    return () => { active = false; };
  }, [authUser?.id]);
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
    // A recuperação de senha está configurada para abrir o site HTTPS.
    // Não processar links de recuperação dentro do app nativo evita que
    // um link antigo seja confundido com o retorno atual do login Google.
    if (Platform.OS !== 'web') return;

    let active = true;

    async function handleRecoveryUrl(url) {
      if (!url) return;
      try {
        const parsedUrl = new URL(url);
        const isMuvoraPagesHost =
          parsedUrl.protocol === 'https:' &&
          (parsedUrl.hostname === 'muvora-web.pages.dev' ||
            parsedUrl.hostname.endsWith('.muvora-web.pages.dev'));
        if (!isMuvoraPagesHost) return;

        const queryPart = url.includes('?') ? url.split('?')[1].split('#')[0] : '';
        const hashPart = url.includes('#') ? url.split('#')[1] : '';
        const params = new URLSearchParams([queryPart, hashPart].filter(Boolean).join('&'));
        const accessToken = params.get('access_token');
        const refreshToken = params.get('refresh_token');
        const code = params.get('code');
        const type = params.get('type');
        if (googleOAuthPending.current && type !== 'recovery') return;

        // Só processa tokens quando o link declara explicitamente recuperação.
        // Links de login (incluindo Google OAuth) são tratados pelo fluxo próprio.
        // A recuperação da conta principal é processada exclusivamente pelo
        // callback global no início do App. Aqui tratamos somente a recuperação
        // independente do módulo Viagens, evitando trocar o mesmo código PKCE
        // duas vezes e criar estados/mensagens incorretos.
        if (active && type === 'recovery' && params.get('flow') === 'travel') {
          if (code) {
            const { error } = await supabase.auth.exchangeCodeForSession(code);
            if (error) throw error;
          } else if (accessToken && refreshToken) {
            const { error } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken
            });
            if (error) throw error;
          } else {
            throw new Error('O link de recuperação não trouxe uma sessão válida. Solicite um novo e-mail.');
          }

          setTravelRecoveryMode(true);
          setPage('group');
          setSelectedGroup(groups.find(item => item.id === 'travel'));
          setSelectedModuleCategory('');
          setActiveTab('Buscar');
        }
      } catch (error) {
        if (active) Alert.alert('Link de recuperação', error?.message || 'Não foi possível validar o link. Solicite um novo e-mail.');
      }
    }

    // Compatível com o domínio oficial e com os aliases de teste/desenvolvimento.
    // A recuperação é validada no navegador antes de trocar a senha.
    // Este fluxo também aceita os links de prévia do Cloudflare Pages.
    // No navegador, lê o endereço atual diretamente para não depender
    // do comportamento do Linking na abertura inicial da página.
    if (typeof window !== 'undefined') {
      handleRecoveryUrl(window.location.href);
    }
    const linkSubscription = Linking.addEventListener('url', event => handleRecoveryUrl(event.url));
    // A tela de recuperação é aberta exclusivamente pelo deep link
    // que contém type=recovery, validado em handleRecoveryUrl acima.
    // Não reagimos ao evento global PASSWORD_RECOVERY: ele pode ser emitido
    // durante a restauração de sessão OAuth e confundir o login com recuperação.

    return () => {
      active = false;
      linkSubscription?.remove?.();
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
    setIsGettingLocation(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert(
          'Permissão necessária',
          'Autorize a localização no navegador ou aparelho para preencher o endereço automaticamente.'
        );
        return;
      }

      let position = null;
      try {
        position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
          mayShowUserSettingsDialog: true
        });
      } catch (highAccuracyError) {
        // Segunda tentativa: GPS com precisão equilibrada, útil quando o sinal está fraco.
        position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
          mayShowUserSettingsDialog: true
        });
      }

      const coords = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude
      };
      setProductCoordinates(coords);

      const normalizePlace = (address = {}) => ({
        street: address.street || address.road || address.pedestrian || address.residential || address.name || '',
        streetNumber: address.streetNumber || address.house_number || address.housenumber || '',
        postalCode: address.postalCode || address.postcode || '',
        district: address.district || address.neighbourhood || address.neighborhood || address.suburb || address.quarter || address.locality || '',
        city: address.city || address.town || address.village || address.municipality || address.county || address.subregion || '',
        region: address.region || address.state || address.state_district || '',
        formattedAddress: address.formattedAddress || address.display_name || ''
      });

      let place = null;

      // Primeiro tenta o serviço nativo do aparelho. Se vier vazio ou incompleto,
      // usa provedores online como alternativa tanto no Android quanto no navegador.
      try {
        const nativePlaces = await Location.reverseGeocodeAsync(coords);
        if (nativePlaces?.[0]) {
          const candidate = normalizePlace(nativePlaces[0]);
          if (candidate.street || candidate.city || candidate.district) place = candidate;
        }
      } catch (nativeGeocodeError) {
        // Continua para os provedores alternativos abaixo.
      }

      const hasUsefulAddress = value =>
        Boolean(value && (value.street || value.city || value.district || value.postalCode));

      if (!hasUsefulAddress(place) || !place.city || !place.region) {
        const providers = [
          async () => {
            const url = new URL('https://photon.komoot.io/reverse');
            url.searchParams.set('lat', String(coords.latitude));
            url.searchParams.set('lon', String(coords.longitude));
            url.searchParams.set('lang', 'pt');
            const response = await fetch(url.toString());
            if (!response.ok) throw new Error('Photon indisponível');
            const data = await response.json();
            const p = data?.features?.[0]?.properties;
            if (!p) return null;
            return normalizePlace({
              street: p.street || p.name,
              streetNumber: p.housenumber,
              postalCode: p.postcode,
              district: p.district || p.suburb || p.locality,
              city: p.city || p.town || p.village || p.county,
              region: p.state,
              formattedAddress: [
                p.name, p.housenumber, p.street, p.district || p.suburb,
                p.city || p.town || p.village, p.state, p.postcode, p.country
              ].filter(Boolean).join(', ')
            });
          },
          async () => {
            const url = new URL('https://nominatim.openstreetmap.org/reverse');
            url.searchParams.set('format', 'jsonv2');
            url.searchParams.set('lat', String(coords.latitude));
            url.searchParams.set('lon', String(coords.longitude));
            url.searchParams.set('addressdetails', '1');
            url.searchParams.set('accept-language', 'pt-BR');
            const response = await fetch(url.toString(), {
              headers: { Accept: 'application/json' }
            });
            if (!response.ok) throw new Error('Nominatim indisponível');
            const data = await response.json();
            if (!data?.address) return null;
            return normalizePlace({
              ...data.address,
              formattedAddress: data.display_name
            });
          }
        ];

        for (const getProviderPlace of providers) {
          try {
            const candidate = await getProviderPlace();
            if (hasUsefulAddress(candidate)) {
              if (!place) place = candidate;
              else {
                // Completa somente os campos ausentes, sem substituir dados já obtidos.
                place = Object.fromEntries(
                  Object.keys(candidate).map(key => [
                    key, place[key] || candidate[key] || ''
                  ])
                );
              }
              if (place.street && place.city && place.region) break;
            }
          } catch (providerError) {
            // Tenta o próximo serviço de mapas.
          }
        }
      }

      if (!hasUsefulAddress(place)) {
        Alert.alert(
          'Endereço não encontrado',
          'As coordenadas foram localizadas, mas os serviços de mapas não conseguiram identificar o endereço. Confira se o GPS está ativado e tente novamente; você também pode preencher manualmente.'
        );
        return;
      }

      const formattedAddress = String(place.formattedAddress || '').trim();
      const formattedParts = formattedAddress.split(',').map(part => part.trim()).filter(Boolean);
      const formattedNumber = formattedParts.slice(1)
        .map(part => part.match(/^(\d+[A-Za-z]?)\b/)?.[1] || '')
        .find(Boolean) || '';
      const formattedZip = formattedAddress.match(/\b\d{5}-?\d{3}\b/)?.[0] || '';

      const gpsStreet = String(place.street || formattedParts[0] || '').trim();
      const gpsNumber = String(place.streetNumber || formattedNumber || '').trim();
      const gpsZip = String(place.postalCode || formattedZip || '').trim();
      const gpsNeighborhood = String(place.district || '').trim();
      const gpsCity = String(place.city || '').trim();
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
            ? `\n\nO mapa não retornou: ${missingFields.join(', ')}. Complete apenas os campos que faltarem.`
            : '\n\nEndereço preenchido. Confira os dados antes de publicar.')
      );
    } catch (error) {
      Alert.alert(
        'Erro de localização',
        error?.message || 'Não foi possível obter sua localização. Verifique a permissão e se o GPS está ativado.'
      );
    } finally {
      setIsGettingLocation(false);
    }
  }

  async function openSellerWhatsApp(product) {
    if (!product?.id) {
      Alert.alert('Contato indisponível', 'Não foi possível identificar este anúncio.');
      return;
    }

    let phone = '';
    try {
      const { data, error } = await supabase.rpc(
        'get_marketplace_listing_whatsapp',
        { p_listing_id: product.id }
      );
      if (error) throw error;
      phone = normalizeWhatsApp(data || '');
    } catch (error) {
      console.error('Erro ao consultar contato do anunciante:', error);
      Alert.alert('Contato indisponível', 'Não foi possível consultar o WhatsApp deste anúncio. Tente novamente.');
      return;
    }

    if (!phone) {
      Alert.alert(
        'Contato indisponível',
        'Este vendedor ainda não disponibilizou um número de WhatsApp neste anúncio.'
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

  // Fotos do Marketplace: redimensionamento e compressão antes do upload (runtime nativo 1.0.3).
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
        // A compressão e o redimensionamento são feitos abaixo, em etapa única.
        quality: 1,
        base64: false
      });

      if (result.canceled || !result.assets) return;

      const newImages = await Promise.all(result.assets.map(async asset => {
        const dimensions = await new Promise((resolve, reject) => {
          Image.getSize(asset.uri, (width, height) => resolve({ width, height }), reject);
        });
        const largestSide = Math.max(dimensions.width, dimensions.height);
        const scale = Math.min(1, 1600 / largestSide);
        const resize = scale < 1
          ? {
              resize: {
                width: Math.max(1, Math.round(dimensions.width * scale)),
                height: Math.max(1, Math.round(dimensions.height * scale))
              }
            }
          : null;
        const optimized = await ImageManipulator.manipulateAsync(
          asset.uri,
          resize ? [resize] : [],
          {
            compress: 0.78,
            format: ImageManipulator.SaveFormat.JPEG,
            base64: true
          }
        );

        if (!optimized?.base64) {
          throw new Error('Não foi possível preparar uma das fotos. Tente selecioná-la novamente.');
        }

        return {
          uri: optimized.uri,
          base64: optimized.base64,
          mimeType: 'image/jpeg',
          name: asset.fileName || 'Foto do anúncio'
        };
      }));

      setProductImages(old => [...old, ...newImages].slice(0, 8));
    } catch (error) {
      Alert.alert('Erro', error?.message || 'Não foi possível abrir a galeria.');
    }
  }

  function removeProductImage(index) {
    setProductImages(old => old.filter((_, i) => i !== index));
  }

  async function startEditListing(product) {
    if (!product?.id || !authUser?.id || String(product.userId) !== String(authUser.id)) {
      Alert.alert('Acesso não permitido', 'Você só pode alterar anúncios publicados pela sua conta.');
      return;
    }

    let privateData = null;
    try {
      const { data, error } = await supabase
        .from('marketplace_listing_private')
        .select('whatsapp,street,street_number,postal_code,neighborhood,latitude,longitude')
        .eq('listing_id', product.id)
        .eq('user_id', authUser.id)
        .maybeSingle();
      if (error) throw error;
      privateData = data || null;
    } catch (error) {
      Alert.alert('Não foi possível abrir a edição', error?.message || 'Falha ao carregar os dados privados do anúncio.');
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
    setSellerWhatsApp(privateData?.whatsapp || '');
    setAddressStreet(privateData?.street || '');
    setAddressNumber(privateData?.street_number || '');
    setAddressZip(privateData?.postal_code || '');
    setAddressNeighborhood(privateData?.neighborhood || '');
    setAddressCity(product.addressCity || product.address?.city || '');
    setAddressState(product.addressState || product.address?.state || '');
    setProductCoordinates(
      privateData?.latitude != null && privateData?.longitude != null
        ? { latitude: privateData.latitude, longitude: privateData.longitude }
        : null
    );
    setPropertyPurpose(product.propertyPurpose || 'Venda');
    setPropertyBedrooms(String(product.bedrooms ?? ''));
    setPropertyBathrooms(String(product.bathrooms ?? ''));
    setPropertyParking(String(product.parkingSpaces ?? ''));
    setPropertyArea(String(product.area ?? ''));
    setPropertyAreaLand(String(product.landArea ?? ''));
    setPropertyCondominium(product.condominium || '');
    setPropertyIptu(product.iptu || '');
    setProductDetails(product.productDetails || {});
    setPage('publish');
  }

  function cancelEditListing() {
    setEditingListing(null);
    setProductImages([]);
    setNewTitle('');
    setNewDescription('');
    setNewPrice('');
    setProductDetails({});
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

      try {
        const { error: comparisonDeleteError } = await supabase
          .from('comparison_offers')
          .delete()
          .eq('source_type', 'listing')
          .eq('source_id', product.id)
          .eq('owner_id', authUser.id);
        if (comparisonDeleteError) console.warn('Não foi possível retirar a oferta do comparador:', comparisonDeleteError);
      } catch (comparisonDeleteError) {
        console.warn('Falha ao limpar oferta do comparador:', comparisonDeleteError);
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
    setProductDetails({});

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
        quality: 1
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

      const adminReady = await loadAdminDashboard();
      if (!adminReady) {
        Alert.alert('Painel administrativo', 'Não foi possível carregar os dados administrativos. Verifique sua conexão e tente novamente.');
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

  async function loadPriceComparison(expandOtherCities = comparisonExpanded) {
    const queryText = comparisonSearch.trim();
    if (!queryText) {
      Alert.alert('Digite um produto', 'Informe o nome do produto que deseja comparar.');
      return;
    }
    setComparisonLoading(true);
    setComparisonSearched(false);
    try {
      let query = supabase
        .from('comparison_offers')
        .select('id,catalog_id,source_id,seller_name,price,city,state,address_label,conditions,created_at,comparison_catalog!inner(title,category)')
        .eq('status', 'active')
        .filter('conditions->>condition', 'eq', comparisonCondition);

      query = query.ilike('comparison_catalog.title', `%${queryText}%`);
      const { data, error } = await query;
      if (error) throw error;

      const offers = (data || []).map(item => ({
        ...item,
        productTitle: item.comparison_catalog?.title || queryText,
        category: item.comparison_catalog?.category || '',
        conditions: item.conditions || {}
      }));

      const cityKey = normalizeComparisonText(comparisonCity);
      const stateKey = normalizeComparisonState(comparisonState);
      const localOffers = cityKey
        ? offers.filter(item =>
            normalizeComparisonText(item.city) === cityKey &&
            (!stateKey || normalizeComparisonState(item.state) === stateKey)
          )
        : offers;

      const sortedLocal = [...localOffers].sort((a,b) => Number(a.price) - Number(b.price));
      const otherOffers = offers
        .filter(item => !localOffers.some(local => local.id === item.id))
        .sort((a,b) => Number(a.price) - Number(b.price));

      setComparisonOffers(expandOtherCities ? [...sortedLocal, ...otherOffers] : sortedLocal);
      setComparisonExpanded(Boolean(expandOtherCities));
      setComparisonSearched(true);
    } catch (error) {
      console.error('Erro ao comparar preços:', error);
      Alert.alert('Comparador de preços', error?.message || 'Não foi possível carregar as ofertas agora.');
      setComparisonOffers([]);
    } finally {
      setComparisonLoading(false);
    }
  }

  async function openComparisonDetails(offer) {
    try {
      let product = products.find(item => String(item.id) === String(offer?.source_id));
      if (!product && offer?.source_id) {
        const { data, error } = await supabase
          .from('marketplace_listings_public')
          .select('id,user_id,seller_type,title,description,category,subcategory,price,images,condition,address,city,state,created_at,property_details')
          .eq('id', offer.source_id)
          .maybeSingle();
        if (error) throw error;
        if (data) {
          const details = data.property_details || {};
          const images = Array.isArray(data.images)
            ? data.images.map(image => typeof image === 'string' ? { uri: image, name: 'Foto do anúncio' } : image)
            : [];
          product = {
            id: data.id,
            title: data.title || offer.productTitle || '',
            category: data.category || offer.category || '',
            subcategory: data.subcategory || '',
            price: Number(data.price) || Number(offer.price) || 0,
            seller: data.seller_type === 'Loja' ? 'Loja' : 'Vendedor',
            type: data.seller_type || 'Pessoa física',
            icon: '📦',
            description: data.description || '',
            images,
            condition: data.condition || offer.conditions?.condition || '',
            location: data.address || [data.city, data.state].filter(Boolean).join(' - '),
            propertyPurpose: details.propertyPurpose || '',
            bedrooms: details.bedrooms ?? '',
            bathrooms: details.bathrooms ?? '',
            parkingSpaces: details.parkingSpaces ?? '',
            area: details.area ?? '',
            landArea: details.landArea ?? '',
            condominium: details.condominium || '',
            iptu: details.iptu || '',
            productDetails: details.productDetails || {},
            address: {
              city: data.city || '',
              state: data.state || ''
            },
            addressStreet: '',
            addressNumber: '',
            addressZip: '',
            addressNeighborhood: '',
            addressCity: data.city || '',
            addressState: data.state || '',
            sellerWhatsApp: '',
            coordinates: null,
            userId: data.user_id,
            createdAt: data.created_at
          };
        }
      }
      if (!product) {
        Alert.alert('Detalhes indisponíveis', 'Não foi possível carregar os detalhes deste anúncio. Tente novamente.');
        return;
      }
      openProduct(product);
    } catch (error) {
      console.error('Erro ao abrir detalhes da oferta:', error);
      Alert.alert('Não foi possível abrir os detalhes', error?.message || 'Tente novamente.');
    }
  }

  function openComparisonWhatsApp(offer) {
    const phone = normalizeWhatsApp(offer?.conditions?.whatsapp);
    if (!phone) {
      Alert.alert('Contato indisponível', 'Este anunciante ainda não informou um WhatsApp válido.');
      return;
    }
    const message = encodeURIComponent(`Olá! Encontrei o anúncio de ${offer.productTitle || 'produto'} no Comparador de Preços da MUVORA. Ainda está disponível?`);
    Linking.openURL(`https://wa.me/${phone}?text=${message}`).catch(() => {
      Alert.alert('Não foi possível abrir o WhatsApp', 'Tente novamente ou use o contato do anúncio.');
    });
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
      productDetails: isProperty ? {} : productDetails,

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
            cacheControl: '31536000',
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
        address: newProduct.location || '',
        city: newProduct.addressCity || '', state: newProduct.addressState || '',
        // Dados privados ficam em marketplace_listing_private, protegidos por RLS.
        property_details: {
          propertyPurpose: newProduct.propertyPurpose || '', bedrooms: newProduct.bedrooms ?? null,
          bathrooms: newProduct.bathrooms ?? null, parkingSpaces: newProduct.parkingSpaces ?? null,
          area: newProduct.area ?? null, landArea: newProduct.landArea ?? null,
          condominium: newProduct.condominium || '', iptu: newProduct.iptu || '',
          productDetails: newProduct.productDetails || {}
        }
      };
      let savedListing;
      if (editingListing?.id) {
        const { data, error } = await supabase.from('marketplace_listings')
          .update(listingPayload).eq('id', editingListing.id).eq('user_id', authUser.id)
          .select('id,user_id').single();
        if (error) throw error;
        savedListing = data;
      } else {
        const { data, error } = await supabase.from('marketplace_listings')
          .insert({ ...listingPayload, user_id: authUser.id }).select('id,user_id').single();
        if (error) throw error;
        savedListing = data;
      }
      newProduct.id = savedListing.id;
      newProduct.userId = authUser.id;

      const { error: privateSaveError } = await supabase
        .from('marketplace_listing_private')
        .upsert({
          listing_id: savedListing.id,
          user_id: authUser.id,
          whatsapp: newProduct.sellerWhatsApp || '',
          street: newProduct.addressStreet || '',
          street_number: newProduct.addressNumber || '',
          postal_code: newProduct.addressZip || '',
          neighborhood: newProduct.addressNeighborhood || '',
          latitude: newProduct.coordinates?.latitude ?? newProduct.coordinates?.lat ?? null,
          longitude: newProduct.coordinates?.longitude ?? newProduct.coordinates?.lng ?? null,
          updated_at: new Date().toISOString()
        }, { onConflict: 'listing_id' });
      if (privateSaveError) {
        if (!editingListing?.id) {
          const { error: rollbackError } = await supabase
            .from('marketplace_listings')
            .delete()
            .eq('id', savedListing.id)
            .eq('user_id', authUser.id);
          if (rollbackError) {
            console.error('Falha ao desfazer anúncio sem dados privados:', rollbackError);
          }
        }
        throw privateSaveError;
      }

      // Sincroniza o anúncio com o Comparador. A identidade é estrita:
      // categoria + subcategoria + título normalizado + condição fica na oferta.
      try {
        const exactIdentityKey = normalizeComparisonText(
          `${newProduct.subcategory || ''} ${newProduct.title || ''}`
        );
        const catalogPayload = {
          module: 'marketplace',
          category: newProduct.category || 'Outros',
          exact_identity_key: exactIdentityKey,
          title: newProduct.title,
          attributes: { subcategory: newProduct.subcategory || '' }
        };
        let { data: catalog, error: catalogLookupError } = await supabase
          .from('comparison_catalog')
          .select('id')
          .eq('module', 'marketplace')
          .eq('category', catalogPayload.category)
          .eq('exact_identity_key', exactIdentityKey)
          .maybeSingle();
        if (catalogLookupError) throw catalogLookupError;

        if (!catalog?.id) {
          const { data: insertedCatalog, error: catalogInsertError } = await supabase
            .from('comparison_catalog')
            .insert(catalogPayload)
            .select('id')
            .single();
          if (catalogInsertError) {
            // Outra publicação pode ter criado a mesma identidade ao mesmo tempo.
            const { data: existingCatalog, error: retryLookupError } = await supabase
              .from('comparison_catalog')
              .select('id')
              .eq('module', 'marketplace')
              .eq('category', catalogPayload.category)
              .eq('exact_identity_key', exactIdentityKey)
              .maybeSingle();
            if (retryLookupError || !existingCatalog?.id) throw catalogInsertError;
            catalog = existingCatalog;
          } else {
            catalog = insertedCatalog;
          }
        }

        const { error: offerError } = await supabase
          .from('comparison_offers')
          .upsert({
            catalog_id: catalog.id,
            owner_id: authUser.id,
            source_type: 'listing',
            source_id: savedListing.id,
            seller_name: newProduct.type === 'Loja' ? 'Loja' : 'Pessoa física',
            price: priceValue,
            currency: 'BRL',
            city: newProduct.addressCity || '',
            state: newProduct.addressState || '',
            // Endereço completo somente para lojas; pessoa física exibe região,
            // evitando publicar o endereço residencial exato no comparador.
            address_label: newProduct.type === 'Loja'
              ? [
                  newProduct.addressStreet,
                  newProduct.addressNumber,
                  newProduct.addressNeighborhood,
                  newProduct.addressCity,
                  newProduct.addressState
                ].filter(Boolean).join(', ')
              : [
                  newProduct.addressNeighborhood,
                  newProduct.addressCity,
                  newProduct.addressState
                ].filter(Boolean).join(', '),
            conditions: {
              condition: newProduct.condition || 'Novo',
              seller_type: newProduct.type || 'Pessoa física',
              subcategory: newProduct.subcategory || '',
              images: uploadedImages
            },
            status: 'active'
          }, { onConflict: 'source_type,source_id' });
        if (offerError) throw offerError;
      } catch (comparisonError) {
        console.error('Anúncio salvo, mas não sincronizou com o comparador:', comparisonError);
        Alert.alert(
          'Anúncio salvo',
          'Seu anúncio foi publicado, mas ainda não entrou no Comparador de Preços. Você pode editar o anúncio para tentar sincronizar novamente.'
        );
      }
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
    setProductDetails({});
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

    const listingId = String(product.id);
    // Pequena tolerância para diferenças de relógio entre o aparelho e o servidor.
    const startsAt = new Date(Date.now() - 5 * 60 * 1000);
    const endsAt = new Date(Date.now() + plan.days * 24 * 60 * 60 * 1000);
    const amount = Number(String(plan.price).replace('R$', '').replace(/\./g, '').replace(',', '.').trim());

    try {
      const { data, error } = await supabase.from('marketplace_promotions').insert({
        listing_id: product.id,
        owner_id: authUser.id,
        plan_name: plan.name,
        amount,
        payment_status: 'pending',
        status: 'active',
        is_demo: true,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString()
      }).select('id').single();

      if (error) throw error;
      if (!data?.id) throw new Error('O banco não confirmou o registro do impulsionamento.');

      // Só ativa no aparelho depois que o banco confirmar a gravação.
      setPremiumListingIds(old => Array.from(new Set([...old, listingId])));
      setProducts(old => old.map(item => String(item.id) === listingId
        ? { ...item, promotionPlan: plan.name, promotionEndsAt: endsAt.toISOString(), isPremium: true }
        : item
      ));
      setPromotionListing(null);
      setPage('myAds');

      setTimeout(() => {
        if (Date.now() >= endsAt.getTime()) {
          setPremiumListingIds(old => old.filter(id => String(id) !== listingId));
          setProducts(old => old.map(item => String(item.id) === listingId
            ? { ...item, isPremium: false }
            : item
          ));
        }
      }, Math.max(0, endsAt.getTime() - Date.now()));

      const message = 'Impulsionamento de TESTE ativado! Seu anúncio ficará em destaque por ' +
        plan.days + ' dias. Nenhuma cobrança foi realizada.';
      if (Platform.OS === 'web') globalThis.alert?.(message);
      else Alert.alert('Destaque ativado!', message);
    } catch (error) {
      console.error('[MUVORA] Falha ao salvar impulsionamento:', error);
      const detail = error?.message || 'Não foi possível confirmar a gravação no banco.';
      const message = 'Não foi possível ativar o destaque. Nenhuma alteração foi confirmada. Detalhe: ' + detail;
      if (Platform.OS === 'web') globalThis.alert?.(message);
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
          else if (page === 'editProfile' || page === 'security') { setPage('home'); setActiveTab('Perfil'); }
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
            resizeMode="contain"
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


  const promotionCategories = [
    'Alimentação', 'Barbearias', 'Beleza e estética', 'Moda',
    'Eletrônicos', 'Casa e decoração', 'Saúde e bem-estar',
    'Serviços', 'Lazer e entretenimento', 'Outros'
  ];

  function promotionMoney(value) {
    return Number(value || 0).toLocaleString('pt-BR', {
      style: 'currency', currency: 'BRL'
    });
  }

  async function pickPromotionMedia() {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permissão necessária', 'Permita o acesso à galeria para selecionar uma foto ou vídeo.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsEditing: false,
        quality: 0.9,
        videoMaxDuration: 60,
        base64: true
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      setPromotionMedia({
        uri: asset.uri,
        base64: asset.base64 || null,
        mimeType: asset.mimeType || (asset.type === 'video' ? 'video/mp4' : 'image/jpeg'),
        type: asset.type === 'video' || String(asset.mimeType || '').startsWith('video/') ? 'video' : 'image',
        name: asset.fileName || 'Mídia da promoção'
      });
    } catch (error) {
      Alert.alert('Erro', error?.message || 'Não foi possível abrir a galeria.');
    }
  }

  function resetPromotionForm() {
    setPromotionTitle('');
    setPromotionDescription('');
    setPromotionAdvertiser(profileData.full_name || authUser?.user_metadata?.full_name || '');
    setPromotionCategory('Alimentação');
    setPromotionOriginalPrice('');
    setPromotionPrice('');
    setPromotionWhatsApp(profileData.phone || '');
    setPromotionCity('');
    setPromotionState('RO');
    setPromotionNeighborhood('');
    setPromotionScope('city');
    setPromotionRegion('');
    setPromotionDuration(2);
    setPromotionMedia(null);
  }

  async function publishBusinessPromotion() {
    if (promotionSaving) return;
    if (!authUser?.id) {
      Alert.alert('Entre na sua conta', 'Faça login para anunciar uma promoção.');
      return;
    }
    if (!promotionAdvertiser.trim() || !promotionTitle.trim() || !promotionDescription.trim()) {
      Alert.alert('Informações obrigatórias', 'Informe o nome da empresa, o título e a descrição da promoção.');
      return;
    }
    if (!promotionCity.trim() || !promotionState.trim()) {
      Alert.alert('Localização necessária', 'Informe a cidade e o estado da promoção.');
      return;
    }
    const phone = normalizeWhatsApp(promotionWhatsApp);
    if (phone.length < 12 || phone.length > 13) {
      Alert.alert('WhatsApp inválido', 'Informe o WhatsApp da empresa com DDD.');
      return;
    }
    const originalValue = promotionOriginalPrice ? Number(String(promotionOriginalPrice).replace(/\D/g, '')) / 100 : null;
    const promoValue = promotionPrice ? Number(String(promotionPrice).replace(/\D/g, '')) / 100 : null;
    if ((originalValue && !promoValue) || (!originalValue && promoValue) ||
        (originalValue && promoValue && originalValue <= promoValue)) {
      Alert.alert('Confira os preços', 'Preencha os dois preços e garanta que o preço promocional seja menor que o original.');
      return;
    }
    if (promotionScope === 'region' && !promotionRegion.trim()) {
      Alert.alert('Região necessária', 'Informe o bairro ou região onde a promoção será válida.');
      return;
    }
    if (!promotionMedia) {
      Alert.alert('Adicione uma mídia', 'Selecione uma foto ou vídeo para divulgar sua promoção.');
      return;
    }

    setPromotionSaving(true);
    try {
      const media = promotionMedia;
      const mimeType = String(media.mimeType || (media.type === 'video' ? 'video/mp4' : 'image/jpeg')).toLowerCase();
      const extension = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' :
        mimeType.includes('quicktime') ? 'mov' : mimeType.startsWith('video/') ? 'mp4' : 'jpg';
      const filePath = `${authUser.id}/offers/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
      let bytes;
      if (media.base64) {
        bytes = base64ToUint8Array(media.base64).buffer;
      } else {
        const response = await fetch(media.uri);
        if (!response.ok) throw new Error('Não foi possível ler o vídeo selecionado.');
        bytes = await response.arrayBuffer();
      }
      if (!bytes || !bytes.byteLength) throw new Error('A mídia selecionada está vazia. Escolha outro arquivo.');
      const { error: uploadError } = await supabase.storage
        .from('muvora-promotion-media')
        .upload(filePath, bytes, {
          contentType: mimeType,
          upsert: false
        });
      if (uploadError) throw uploadError;
      const { data: publicData } = supabase.storage
        .from('muvora-promotion-media').getPublicUrl(filePath);
      const startsAt = new Date();
      const endsAt = new Date(startsAt.getTime() + promotionDuration * 24 * 60 * 60 * 1000);
      const payload = {
        owner_id: authUser.id,
        advertiser_name: promotionAdvertiser.trim(),
        title: promotionTitle.trim(),
        description: promotionDescription.trim(),
        category: promotionCategory,
        original_price: originalValue,
        promotional_price: promoValue,
        media_url: publicData.publicUrl,
        media_type: media.type,
        whatsapp: phone,
        city: promotionCity.trim(),
        state: promotionState.trim().toUpperCase(),
        neighborhood: promotionNeighborhood.trim() || null,
        targeting_scope: promotionScope,
        target_region: promotionScope === 'region' ? promotionRegion.trim() : null,
        duration_days: promotionDuration,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        status: 'active',
        payment_status: 'demo',
        is_demo: true
      };
      const { data, error } = await supabase
        .from('business_promotions')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      setBusinessPromotions(old => [data, ...old]);
      setSelectedBusinessPromotion(data);
      setPage('offerDetail');
      resetPromotionForm();
      Alert.alert('Promoção publicada!', 'Sua oferta já está visível na MUVORA em modo demonstrativo. Nenhuma cobrança foi realizada.');
    } catch (error) {
      Alert.alert('Não foi possível publicar', error?.message || 'Tente novamente.');
    } finally {
      setPromotionSaving(false);
    }
  }

  function openBusinessPromotion(offer) {
    setSelectedBusinessPromotion(offer);
    setPage('offerDetail');
  }

  async function changeBusinessPromotionStatus(offer, status) {
    try {
      const { data, error } = await supabase
        .from('business_promotions')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', offer.id)
        .eq('owner_id', authUser.id)
        .select()
        .single();
      if (error) throw error;
      setBusinessPromotions(old => old.map(item => item.id === data.id ? data : item));
      if (selectedBusinessPromotion?.id === data.id) setSelectedBusinessPromotion(data);
      Alert.alert('Promoção atualizada', status === 'paused' ? 'A promoção foi pausada.' : 'A promoção foi reativada.');
    } catch (error) {
      Alert.alert('Erro ao atualizar', error?.message || 'Tente novamente.');
    }
  }

  function renderBusinessPromotionCard(offer) {
    const expired = new Date(offer.ends_at).getTime() <= Date.now();
    const remainingDays = Math.max(0, Math.ceil((new Date(offer.ends_at).getTime() - Date.now()) / 86400000));
    const discount = offer.original_price && offer.promotional_price
      ? Math.round((1 - Number(offer.promotional_price) / Number(offer.original_price)) * 100)
      : null;
    return (
      <Pressable
        key={offer.id}
        onPress={() => openBusinessPromotion(offer)}
        style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 15, overflow: 'hidden', marginBottom: 12 }}
      >
        {offer.media_url ? (
          offer.media_type === 'video'
            ? <AdVideoPreview uri={offer.media_url} style={{ width: '100%', height: 170 }} />
            : <Image source={{ uri: offer.media_url }} style={{ width: '100%', height: 170, resizeMode: 'cover' }} />
        ) : null}
        <View style={{ padding: 13 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: C.green, fontSize: 11, fontWeight: '900' }}>{offer.category?.toUpperCase()}</Text>
            {discount ? <Text style={{ color: C.gold, fontWeight: '900' }}>{discount}% OFF</Text> : null}
          </View>
          <Text style={{ color: C.white, fontSize: 17, fontWeight: '900', marginTop: 5 }}>{offer.title}</Text>
          <Text style={{ color: C.muted, fontSize: 12, marginTop: 3 }}>{offer.advertiser_name} · {offer.city}/{offer.state}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 8 }}>
            {offer.original_price ? <Text style={{ color: C.muted, fontSize: 13, textDecorationLine: 'line-through' }}>{promotionMoney(offer.original_price)}</Text> : null}
            {offer.promotional_price ? <Text style={{ color: C.green, fontSize: 21, fontWeight: '900' }}>{promotionMoney(offer.promotional_price)}</Text> : null}
          </View>
          <Text style={{ color: expired ? '#F28B82' : C.muted, fontSize: 11, marginTop: 6 }}>
            {expired ? 'Promoção encerrada' : offer.status === 'paused' ? 'Promoção pausada' : remainingDays === 0 ? 'Encerra em menos de 24 horas' : `${remainingDays} dia(s) restante(s)`}
          </Text>
        </View>
      </Pressable>
    );
  }

  function renderBusinessOffers() {
    const now = Date.now();
    const publicOffers = businessPromotions.filter(offer =>
      offer.status === 'active' && new Date(offer.starts_at).getTime() <= now &&
      new Date(offer.ends_at).getTime() > now &&
      (!offersCityFilter.trim() || offer.city.toLowerCase().includes(offersCityFilter.trim().toLowerCase())) &&
      (offer.targeting_scope !== 'region' || (offersRegionFilter.trim() && String(offer.target_region || '').toLowerCase().includes(offersRegionFilter.trim().toLowerCase()))) &&
      (offersCategoryFilter === 'Todas' || offer.category === offersCategoryFilter)
    );
    return (
      <>
        {header('MUVORA OFERTAS', 'Descontos e promoções perto de você')}
        <View style={{ backgroundColor: C.darkGreen, padding: 16, borderRadius: 15, marginBottom: 15 }}>
          <Text style={{ color: C.green, fontWeight: '900', fontSize: 12 }}>OPORTUNIDADES POR TEMPO LIMITADO</Text>
          <Text style={{ color: C.white, fontSize: 20, fontWeight: '900', marginTop: 5 }}>Boas ofertas, na hora certa.</Text>
          <Text style={{ color: '#D0E6E2', fontSize: 13, marginTop: 5 }}>Encontre promoções de empresas da sua cidade ou região.</Text>
        </View>
        <Pressable style={styles.primaryButton} onPress={() => { resetPromotionForm(); setPage('offerPublish'); }}>
          <Text style={styles.primaryButtonText}>＋ Anunciar uma promoção</Text>
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={() => setPage('myOffers')}>
          <Text style={styles.secondaryButtonText}>Minhas promoções</Text>
        </Pressable>
        <TextInput style={styles.input} placeholder="Filtrar por cidade" placeholderTextColor="#82909B" value={offersCityFilter} onChangeText={setOffersCityFilter} />
        <TextInput style={styles.input} placeholder="Filtrar por bairro/região (para ofertas locais)" placeholderTextColor="#82909B" value={offersRegionFilter} onChangeText={setOffersRegionFilter} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 10 }}>
          {['Todas', ...promotionCategories].map(category => (
            <Pressable key={category} onPress={() => setOffersCategoryFilter(category)} style={[styles.chip, offersCategoryFilter === category && styles.chipSelected]}>
              <Text style={styles.chipText}>{category}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <Text style={styles.sectionTitle}>{publicOffers.length} promoção(ões) ativa(s)</Text>
        {promotionLoading ? <Text style={styles.empty}>Carregando promoções...</Text> : null}
        {!promotionLoading && publicOffers.length === 0 ? (
          <View style={styles.emptyCategory}>
            <Text style={styles.emptyCategoryIcon}>🏷️</Text>
            <Text style={styles.emptyCategoryTitle}>Ainda não há promoções por aqui</Text>
            <Text style={styles.emptyCategoryText}>Quando empresas publicarem ofertas para esta cidade, elas aparecerão nesta área.</Text>
          </View>
        ) : publicOffers.map(renderBusinessPromotionCard)}
      </>
    );
  }

  function renderPromotionPublish() {
    return (
      <>
        {header('Anunciar promoção', 'Divulgue uma oferta da sua empresa')}
        <Pressable onPress={() => setPage('offers')}><Text style={styles.back}>← Voltar para MUVORA OFERTAS</Text></Pressable>
        <Text style={styles.fieldLabel}>Nome da empresa</Text>
        <TextInput style={styles.input} placeholder="Ex.: Barbearia do João" placeholderTextColor="#82909B" value={promotionAdvertiser} onChangeText={setPromotionAdvertiser} />
        <Text style={styles.fieldLabel}>Título da promoção</Text>
        <TextInput style={styles.input} placeholder="Ex.: Corte masculino com desconto" placeholderTextColor="#82909B" value={promotionTitle} onChangeText={setPromotionTitle} />
        <Text style={styles.fieldLabel}>Descrição da oferta</Text>
        <TextInput style={[styles.input, styles.multiline]} placeholder="Explique as condições da promoção..." placeholderTextColor="#82909B" value={promotionDescription} onChangeText={setPromotionDescription} multiline />
        <Text style={styles.fieldLabel}>Categoria</Text>
        <View style={styles.chips}>
          {promotionCategories.map(category => (
            <Pressable key={category} onPress={() => setPromotionCategory(category)} style={[styles.chip, promotionCategory === category && styles.chipSelected]}>
              <Text style={styles.chipText}>{category}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.fieldLabel}>Preço normal (opcional)</Text>
        <TextInput style={styles.input} placeholder="R$ 35,00" placeholderTextColor="#82909B" keyboardType="decimal-pad" value={promotionOriginalPrice} onChangeText={value => setPromotionOriginalPrice(formatCurrencyInput(value))} />
        <Text style={styles.fieldLabel}>Preço promocional (opcional)</Text>
        <TextInput style={styles.input} placeholder="R$ 25,00" placeholderTextColor="#82909B" keyboardType="decimal-pad" value={promotionPrice} onChangeText={value => setPromotionPrice(formatCurrencyInput(value))} />
        <Text style={styles.fieldLabel}>Foto ou vídeo da promoção</Text>
        <Pressable style={styles.photoPicker} onPress={pickPromotionMedia}>
          <Text style={styles.photoPickerIcon}>📷</Text>
          <Text style={styles.photoPickerText}>Selecionar foto ou vídeo (até 60 segundos)</Text>
          <Text style={styles.subtitle}>{promotionMedia?.name || 'Nenhuma mídia selecionada'}</Text>
        </Pressable>
        {promotionMedia?.uri ? (promotionMedia.type === 'video'
          ? <AdVideoPreview uri={promotionMedia.uri} style={{ width: '100%', height: 190, borderRadius: 12 }} />
          : <Image source={{ uri: promotionMedia.uri }} style={{ width: '100%', height: 190, borderRadius: 12, resizeMode: 'cover' }} />) : null}
        <Text style={styles.fieldLabel}>WhatsApp da empresa</Text>
        <TextInput style={styles.input} placeholder="(69) 99999-9999" placeholderTextColor="#82909B" keyboardType="phone-pad" value={promotionWhatsApp} onChangeText={setPromotionWhatsApp} />
        <Text style={styles.fieldLabel}>Cidade</Text>
        <TextInput style={styles.input} placeholder="Ex.: Porto Velho" placeholderTextColor="#82909B" value={promotionCity} onChangeText={setPromotionCity} />
        <Text style={styles.fieldLabel}>Estado</Text>
        <TextInput style={styles.input} placeholder="Ex.: RO" placeholderTextColor="#82909B" value={promotionState} onChangeText={setPromotionState} autoCapitalize="characters" />
        <Text style={styles.fieldLabel}>Alcance da promoção</Text>
        <View style={styles.chips}>
          <Pressable style={[styles.chip, promotionScope === 'city' && styles.chipSelected]} onPress={() => setPromotionScope('city')}><Text style={styles.chipText}>Cidade inteira</Text></Pressable>
          <Pressable style={[styles.chip, promotionScope === 'region' && styles.chipSelected]} onPress={() => setPromotionScope('region')}><Text style={styles.chipText}>Região específica</Text></Pressable>
        </View>
        {promotionScope === 'region' ? <>
          <Text style={styles.fieldLabel}>Bairro/região atendida</Text>
          <TextInput style={styles.input} placeholder="Ex.: Centro, Zona Sul..." placeholderTextColor="#82909B" value={promotionRegion} onChangeText={setPromotionRegion} />
        </> : null}
        <Text style={styles.fieldLabel}>Bairro da empresa (opcional)</Text>
        <TextInput style={styles.input} placeholder="Ex.: Centro" placeholderTextColor="#82909B" value={promotionNeighborhood} onChangeText={setPromotionNeighborhood} />
        <Text style={styles.fieldLabel}>Tempo de divulgação</Text>
        <View style={styles.chips}>
          {[1, 2, 7, 15, 30].map(days => (
            <Pressable key={days} style={[styles.chip, promotionDuration === days && styles.chipSelected]} onPress={() => setPromotionDuration(days)}>
              <Text style={styles.chipText}>{days} {days === 1 ? 'dia' : 'dias'}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.notice}>
          <Text style={styles.noticeText}>MODO DE DEMONSTRAÇÃO: a promoção será publicada imediatamente pelo período escolhido. Nenhuma cobrança será realizada nesta versão. Os preços dos planos e o pagamento real serão configurados depois.</Text>
        </View>
        <Pressable style={styles.primaryButton} disabled={promotionSaving} onPress={publishBusinessPromotion}>
          <Text style={styles.primaryButtonText}>{promotionSaving ? 'Publicando promoção...' : 'Publicar promoção'}</Text>
        </Pressable>
      </>
    );
  }

  function renderMyBusinessOffers() {
    const mine = businessPromotions.filter(offer => String(offer.owner_id) === String(authUser?.id));
    return (
      <>
        {header('Minhas promoções', 'Gerencie as ofertas da sua empresa')}
        <Pressable style={styles.primaryButton} onPress={() => { resetPromotionForm(); setPage('offerPublish'); }}>
          <Text style={styles.primaryButtonText}>＋ Criar nova promoção</Text>
        </Pressable>
        {mine.length === 0 ? <Text style={styles.empty}>Você ainda não publicou promoções.</Text> : mine.map(offer => (
          <View key={offer.id} style={styles.myAdCard}>
            {renderBusinessPromotionCard(offer)}
            <Text style={styles.groupDescription}>Situação: {new Date(offer.ends_at).getTime() <= Date.now() ? 'Encerrada' : offer.status === 'paused' ? 'Pausada' : 'Ativa'}</Text>
            {new Date(offer.ends_at).getTime() > Date.now() ? (
              <Pressable style={styles.secondaryButton} onPress={() => changeBusinessPromotionStatus(offer, offer.status === 'paused' ? 'active' : 'paused')}>
                <Text style={styles.secondaryButtonText}>{offer.status === 'paused' ? 'Reativar promoção' : 'Pausar promoção'}</Text>
              </Pressable>
            ) : null}
          </View>
        ))}
      </>
    );
  }

  function renderBusinessPromotionDetail() {
    const offer = selectedBusinessPromotion;
    if (!offer) return renderBusinessOffers();
    const expired = new Date(offer.ends_at).getTime() <= Date.now();
    return (
      <>
        <Pressable onPress={() => setPage('offers')}><Text style={styles.back}>← Voltar para ofertas</Text></Pressable>
        {offer.media_url ? (offer.media_type === 'video'
          ? <AdVideoPreview uri={offer.media_url} style={{ width: '100%', height: 230, borderRadius: 14 }} />
          : <Image source={{ uri: offer.media_url }} style={{ width: '100%', height: 230, borderRadius: 14, resizeMode: 'cover' }} />) : null}
        <Text style={[styles.eyebrow, { marginTop: 14 }]}>{offer.category}</Text>
        <Text style={styles.pageTitle}>{offer.title}</Text>
        <Text style={styles.subtitle}>{offer.advertiser_name} · {offer.city}/{offer.state}</Text>
        <Text style={styles.infoText}>{offer.description}</Text>
        <View style={styles.detailBox}>
          {offer.original_price ? <Text style={{ color: C.muted, textDecorationLine: 'line-through' }}>Preço normal: {promotionMoney(offer.original_price)}</Text> : null}
          {offer.promotional_price ? <Text style={{ color: C.green, fontSize: 25, fontWeight: '900', marginTop: 5 }}>Agora: {promotionMoney(offer.promotional_price)}</Text> : null}
          <Text style={styles.infoText}>Validade: até {new Date(offer.ends_at).toLocaleString('pt-BR')}</Text>
          <Text style={styles.infoText}>Alcance: {offer.targeting_scope === 'region' ? offer.target_region : 'Toda a cidade'}</Text>
          {offer.neighborhood ? <Text style={styles.infoText}>Bairro: {offer.neighborhood}</Text> : null}
          <Text style={styles.infoText}>Situação: {expired ? 'Encerrada' : offer.status === 'paused' ? 'Pausada' : 'Ativa'}</Text>
        </View>
        {!expired && offer.status === 'active' ? (
          <Pressable style={styles.primaryButton} onPress={() => { const phone = normalizeWhatsApp(offer.whatsapp); const message = encodeURIComponent(`Olá! Vi a promoção "${offer.title}" no MUVORA e gostaria de saber mais.`); Linking.openURL(`https://wa.me/${phone}?text=${message}`).catch(() => Alert.alert('Não foi possível abrir o WhatsApp', 'Tente novamente.')); }}>
            <Text style={styles.primaryButtonText}>💬 Aproveitar promoção pelo WhatsApp</Text>
          </Pressable>
        ) : null}
      </>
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

        <Pressable
          onPress={openBusinessHub}
          style={{ backgroundColor: '#173D3A', borderWidth: 1, borderColor: C.green, borderRadius: 18, padding: 18, marginBottom: 20 }}
        >
          <Text style={{ color: C.green, fontSize: 11, fontWeight: '900', letterSpacing: 1 }}>PARA EMPRESAS E PROFISSIONAIS</Text>
          <Text style={{ color: C.white, fontSize: 21, fontWeight: '900', marginTop: 8 }}>🏢 MUVORA NEGÓCIOS</Text>
          <Text style={{ color: '#D2E5E2', fontSize: 12, lineHeight: 18, marginTop: 6 }}>Crie o espaço da sua empresa, organize seus serviços e fique mais perto dos seus clientes.</Text>
          <Text style={{ color: C.green, fontWeight: '900', marginTop: 13 }}>Conhecer e cadastrar meu negócio →</Text>
        </Pressable>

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

        <View style={styles.adsHeading}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>🏷️ MUVORA OFERTAS</Text>
            <Text style={styles.subtitle}>Descontos e promoções por tempo limitado</Text>
          </View>
          <Pressable onPress={() => setPage('offers')}>
            <Text style={styles.seeAll}>Ver ofertas →</Text>
          </Pressable>
        </View>
        {businessPromotions.filter(offer => offer.status === 'active' && new Date(offer.ends_at).getTime() > Date.now()).slice(0, 2).length
          ? businessPromotions.filter(offer => offer.status === 'active' && new Date(offer.ends_at).getTime() > Date.now()).slice(0, 2).map(renderBusinessPromotionCard)
          : <View style={styles.emptyCategory}>
              <Text style={styles.emptyCategoryIcon}>🏷️</Text>
              <Text style={styles.emptyCategoryTitle}>Promoções chegando em breve</Text>
              <Text style={styles.emptyCategoryText}>As melhores oportunidades da sua cidade aparecerão aqui.</Text>
            </View>}
        <Pressable style={styles.secondaryButton} onPress={() => setPage('offers')}>
          <Text style={styles.secondaryButtonText}>Explorar MUVORA OFERTAS</Text>
        </Pressable>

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

        <Pressable
          style={[styles.secondaryButton, { borderColor: C.green, marginBottom: 12 }]}
          onPress={() => {
            setComparisonVisible(old => !old);
            setComparisonSearched(false);
          }}
        >
          <Text style={[styles.secondaryButtonText, { color: C.green }]}>
            ⚖️ {comparisonVisible ? 'Fechar comparador de preços' : 'COMPARADOR DE PREÇOS'}
          </Text>
        </Pressable>

        {comparisonVisible && (
          <View style={{ backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 16 }}>
            <Text style={styles.sectionTitle}>Compare ofertas automaticamente</Text>
            <Text style={styles.subtitle}>
              A MUVORA reúne anúncios com o mesmo título, categoria e subcategoria. Os preços aparecem do menor para o maior.
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Qual produto deseja comparar? Ex.: iPhone 15"
              placeholderTextColor="#82909B"
              value={comparisonSearch}
              onChangeText={setComparisonSearch}
            />
            <TextInput
              style={styles.input}
              placeholder="Sua cidade (para priorizar ofertas locais)"
              placeholderTextColor="#82909B"
              value={comparisonCity}
              onChangeText={setComparisonCity}
            />
            <TextInput
              style={styles.input}
              placeholder="Estado (opcional, ex.: RO)"
              placeholderTextColor="#82909B"
              value={comparisonState}
              onChangeText={setComparisonState}
            />
            <Text style={styles.fieldLabel}>Condição do produto</Text>
            <View style={styles.chips}>
              {['Novo', 'Usado'].map(condition => (
                <Pressable
                  key={condition}
                  style={[styles.chip, comparisonCondition === condition && styles.chipSelected]}
                  onPress={() => {
                    setComparisonCondition(condition);
                    setComparisonSearched(false);
                  }}
                >
                  <Text style={styles.chipText}>{condition}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable
              style={styles.primaryButton}
              disabled={comparisonLoading}
              onPress={() => loadPriceComparison(false)}
            >
              <Text style={styles.primaryButtonText}>
                {comparisonLoading ? 'Buscando ofertas...' : 'Comparar preços'}
              </Text>
            </Pressable>

            {comparisonSearched && (
              <>
                <Text style={styles.sectionTitle}>
                  {comparisonOffers.length} oferta(s) encontrada(s)
                </Text>
                {comparisonOffers.length === 0 ? (
                  <Text style={styles.empty}>
                    Nenhuma oferta encontrada nesta cidade para este produto e condição.
                  </Text>
                ) : comparisonOffers.map(offer => (
                  <View key={offer.id} style={{ backgroundColor: C.bg, borderColor: C.border, borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 10 }}>
                    <Text style={{ color: C.green, fontWeight: '800', fontSize: 12 }}>
                      {offer.conditions?.condition || comparisonCondition} · {offer.seller_name || 'Anunciante'}
                    </Text>
                    <Text style={{ color: C.white, fontSize: 16, fontWeight: '800', marginTop: 4 }}>
                      {offer.productTitle}
                    </Text>
                    <Text style={{ color: C.green, fontSize: 20, fontWeight: '900', marginTop: 4 }}>
                      {Number(offer.price || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </Text>
                    <Text style={{ color: C.muted, fontSize: 12, marginTop: 5 }}>
                      📍 {offer.address_label || [offer.city, offer.state].filter(Boolean).join(' - ') || 'Endereço não informado'}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                      <Pressable
                        style={[styles.secondaryButton, { flex: 1, marginTop: 0, marginBottom: 0, borderColor: C.green }]}
                        onPress={() => openComparisonDetails(offer)}
                      >
                        <Text style={[styles.secondaryButtonText, { color: C.green }]}>👁️ Ver detalhes</Text>
                      </Pressable>
                      <Pressable
                        style={[styles.secondaryButton, { flex: 1, marginTop: 0, marginBottom: 0 }]}
                        onPress={() => openComparisonWhatsApp(offer)}
                      >
                        <Text style={styles.secondaryButtonText}>💬 Falar com anunciante</Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
                {!comparisonExpanded && comparisonCity.trim() !== '' && (
                  <Pressable
                    style={styles.secondaryButton}
                    onPress={() => loadPriceComparison(true)}
                  >
                    <Text style={styles.secondaryButtonText}>Ver ofertas de outras cidades</Text>
                  </Pressable>
                )}
                {comparisonExpanded && (
                  <Pressable
                    style={styles.secondaryButton}
                    onPress={() => loadPriceComparison(false)}
                  >
                    <Text style={styles.secondaryButtonText}>Mostrar somente minha cidade</Text>
                  </Pressable>
                )}
              </>
            )}
          </View>
        )}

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
          {filtered.length} anúncio(s) carregado(s) nesta busca
        </Text>

        {filtered.length === 0
          ? <Text style={styles.empty}>
              {marketplaceLoading ? 'Carregando anúncios...' : 'Nenhum anúncio encontrado entre os anúncios carregados.'}
            </Text>
          : filtered.map(productCard)}

        {marketplaceHasMore && (
          <Pressable
            style={[styles.secondaryButton, { borderColor: C.green, marginTop: 8 }]}
            disabled={marketplaceLoading}
            onPress={() => loadMarketplacePage(false)}
          >
            <Text style={[styles.secondaryButtonText, { color: C.green }]}>
              {marketplaceLoading ? 'Carregando...' : 'Carregar mais anúncios'}
            </Text>
          </Pressable>
        )}
        {!marketplaceHasMore && filtered.length > 0 && (
          <Text style={[styles.subtitle, { textAlign: 'center', marginTop: 8 }]}>
            Você chegou ao fim dos anúncios disponíveis.
          </Text>
        )}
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

        <View style={styles.productDetailBox}>
          {images.length > 0 ? (
            <View style={styles.productGallery}>
              {images.length === 1 ? (
                <View style={styles.productSingleImageWrap}>
                  <Image
                    source={{ uri: typeof images[0] === 'string' ? images[0] : images[0].uri }}
                    style={styles.productSingleImage}
                    resizeMode="cover"
                  />
                </View>
              ) : (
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
                    <View key={index} style={styles.productDetailImageWrap}>
                      <Image
                        source={{ uri: typeof img === 'string' ? img : img.uri }}
                        style={styles.productDetailImage}
                        resizeMode="cover"
                      />
                    </View>
                  ))}
                </ScrollView>
              )}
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
            {Object.entries(selectedProduct.productDetails || {}).filter(([, value]) => String(value ?? '').trim()).length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Detalhes específicos</Text>
                <View style={styles.infoBox}>
                  {getMarketplaceDetailFields(selectedProduct.category, selectedProduct.subcategory)
                    .filter(field => String(selectedProduct.productDetails?.[field.key] ?? '').trim())
                    .map(field => (
                      <Text key={field.key} style={styles.infoText}>
                        {field.label}: {selectedProduct.productDetails[field.key]}
                      </Text>
                    ))}
                </View>
              </>
            )}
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
                <Image source={{ uri: img.uri }} style={styles.productPreviewImage} resizeMode="contain" />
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
            <Text style={styles.sectionTitle}>Detalhes específicos do produto</Text>
            <Text style={styles.subtitle}>Os campos mudam conforme a categoria. Preencha os detalhes que ajudam o comprador a conhecer melhor o item.</Text>
            {getMarketplaceDetailFields(selectedCategory, selectedSubcategory).map(field => (
              <React.Fragment key={field.key}>
                <Text style={styles.fieldLabel}>{field.label}</Text>
                <TextInput
                  style={[styles.input, field.multiline && styles.multiline]}
                  placeholder={field.placeholder}
                  placeholderTextColor="#82909B"
                  value={String(productDetails[field.key] ?? '')}
                  onChangeText={value => setProductDetails(old => ({ ...old, [field.key]: value }))}
                  keyboardType={field.numeric ? 'numeric' : 'default'}
                  multiline={Boolean(field.multiline)}
                />
              </React.Fragment>
            ))}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, marginBottom: 8 }}>
              <Pressable onPress={() => loadAdminSection(adminSection, { offset: Math.max(0, adminOffset - 30) })} disabled={adminOffset === 0 || adminSectionLoading} style={{ padding: 11, borderRadius: 9, backgroundColor: adminOffset === 0 ? '#26343D' : C.darkGreen, opacity: adminOffset === 0 ? 0.5 : 1 }}>
                <Text style={{ color: C.white, fontWeight: '700' }}>← Anterior</Text>
              </Pressable>
              <Text style={styles.orderInfo}>Página {Math.floor(adminOffset / 30) + 1}</Text>
              <Pressable onPress={() => loadAdminSection(adminSection, { offset: adminOffset + 30 })} disabled={!adminHasMore || adminSectionLoading} style={{ padding: 11, borderRadius: 9, backgroundColor: !adminHasMore ? '#26343D' : C.darkGreen, opacity: !adminHasMore ? 0.5 : 1 }}>
                <Text style={{ color: C.white, fontWeight: '700' }}>Próxima →</Text>
              </Pressable>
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
        redirectTo: (Platform.OS === 'web' && typeof window !== 'undefined'
          ? window.location.origin
          : 'https://muvora-web.pages.dev') + '/?flow=travel'
      });
      if (error) throw error;
      Alert.alert('E-mail enviado', 'Confira sua caixa de entrada, Spam e Promoções. Abra o link para cadastrar uma nova senha.');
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
                resizeMode="cover"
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
              {product.images?.[0]?.uri ? <Image source={{ uri: product.images[0].uri }} style={styles.productCardImage} resizeMode="contain" /> : <Text style={styles.adIconSmall}>{product.icon || '📦'}</Text>}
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
          <Text style={styles.noticeText}>MODO DE TESTE: ao escolher um plano, o anúncio recebe destaque imediatamente. Nenhuma cobrança será realizada. A integração com o Mercado Pago será feita posteriormente.</Text>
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

  async function loadAdminDashboard() {
    setAdminLoading(true);
    setAdminError('');
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!userData?.user?.id) throw new Error('Sua sessão expirou. Entre novamente.');
      const { data: isAdmin, error: accessError } = await supabase.rpc('muvora_is_admin');
      if (accessError) throw accessError;
      if (isAdmin !== true) {
        setAdminAuthorized(false);
        setPage('home');
        throw new Error('Acesso administrativo não autorizado para esta conta.');
      }
      const [metricsResult, financeResult, operationsResult] = await Promise.all([
        supabase.rpc('muvora_admin_dashboard_metrics'),
        supabase.rpc('muvora_admin_financial_overview'),
        supabase.rpc('muvora_admin_operations_overview')
      ]);
      if (metricsResult.error) throw metricsResult.error;
      if (financeResult.error) throw financeResult.error;
      if (operationsResult.error) throw operationsResult.error;
      const toMetricMap = rows => Object.fromEntries(
        (Array.isArray(rows) ? rows : []).map(item => [item.metric, Number(item.value || 0)])
      );
      setAdminMetrics(toMetricMap(metricsResult.data));
      setAdminFinancial(Array.isArray(financeResult.data) ? financeResult.data : []);
      setAdminOperations(toMetricMap(operationsResult.data));
      setAdminAuthorized(true);
      setAdminLastUpdated(new Date());
      return true;
    } catch (error) {
      console.log('Erro ao carregar Central do CEO:', error?.message);
      setAdminError(error?.message || 'Não foi possível carregar os dados.');
      return false;
    } finally {
      setAdminLoading(false);
    }
  }

  async function loadAdminSupportMessages(ticketId) {
    if (!ticketId) return;
    if (adminSelectedTicketId === ticketId) {
      setAdminSelectedTicketId(null);
      setAdminSupportMessages([]);
      setAdminSupportMessagesError('');
      return;
    }
    setAdminSelectedTicketId(ticketId);
    setAdminSupportMessages([]);
    setAdminSupportMessagesError('');
    setAdminSupportMessagesLoading(true);
    try {
      const { data, error } = await supabase.rpc('muvora_admin_list_support_messages', {
        p_limit: 100,
        p_offset: 0,
        p_ticket_id: ticketId
      });
      if (error) throw error;
      setAdminSupportMessages(Array.isArray(data) ? data : []);
    } catch (error) {
      console.log('Erro ao consultar conversa de suporte:', error?.message);
      setAdminSupportMessagesError(error?.message || 'Não foi possível carregar a conversa.');
    } finally {
      setAdminSupportMessagesLoading(false);
    }
  }


  async function refreshAdminSupportMessages(ticketId) {
    if (!ticketId) return;
    setAdminSupportMessagesLoading(true);
    setAdminSupportMessagesError('');
    try {
      const { data, error } = await supabase.rpc('muvora_admin_list_support_messages', { p_limit: 100, p_offset: 0, p_ticket_id: ticketId });
      if (error) throw error;
      setAdminSupportMessages(Array.isArray(data) ? data : []);
    } catch (error) {
      setAdminSupportMessagesError(error?.message || 'Não foi possível atualizar as mensagens.');
    } finally { setAdminSupportMessagesLoading(false); }
  }

  async function sendAdminSupportReply(ticketId) {
    const message = String(adminSupportReplyDraft || '').trim();
    if (!ticketId || !message || adminSupportReplySending) return;
    setAdminSupportReplySending(true);
    setAdminSupportMessagesError('');
    try {
      const { error } = await supabase.rpc('muvora_admin_reply_support_ticket', { p_ticket_id: ticketId, p_message: message });
      if (error) throw error;
      setAdminSupportReplyDraft('');
      await refreshAdminSupportMessages(ticketId);
      await loadAdminSection('support', { offset: adminOffset, filter: adminStatusFilter });
    } catch (error) {
      setAdminSupportMessagesError(error?.message || 'Não foi possível enviar a resposta.');
    } finally { setAdminSupportReplySending(false); }
  }

  async function executeAdminSupportStatusChange(action) {
    if (!action?.id || !action?.status) return;
    setAdminActionLoadingId(action.id);
    setAdminSectionError('');
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData?.session?.user?.id) throw new Error('Sua sessão expirou. Entre novamente.');
      const { data: isAdmin, error: adminError } = await supabase.rpc('muvora_is_admin');
      if (adminError) throw adminError;
      if (!isAdmin) throw new Error('Acesso administrativo negado.');
      const { error } = await supabase.rpc('muvora_admin_update_support_ticket_status', { p_ticket_id: action.id, p_new_status: action.status });
      if (error) throw error;
      setAdminPendingAction(null);
      await loadAdminSection('support', { offset: adminOffset, filter: adminStatusFilter });
      if (adminSelectedTicketId === action.id) await refreshAdminSupportMessages(action.id);
    } catch (error) {
      setAdminSectionError(error?.message || 'Não foi possível atualizar o chamado.');
    } finally { setAdminActionLoadingId(null); }
  }

  async function loadAdminSection(section, options = {}) {
    const offset = Number.isFinite(options.offset) ? options.offset : 0;
    const filter = options.filter !== undefined ? options.filter : (section === adminSection ? adminStatusFilter : 'all');
    const status = filter === 'all' ? null : filter;
    const requests = {
      users: ['muvora_admin_list_profiles', { p_limit: 30, p_offset: offset }],
      stores: ['muvora_admin_list_stores', { p_limit: 30, p_offset: offset, p_status: status }],
      campaigns: ['muvora_admin_list_ad_campaigns', { p_limit: 30, p_offset: offset, p_status: status }],
      subscriptions: ['muvora_admin_list_subscriptions', { p_limit: 30, p_offset: offset, p_status: status }],
      transactions: ['muvora_admin_list_payment_transactions', { p_limit: 30, p_offset: offset, p_status: status }],
      paymentIntents: ['muvora_admin_list_payment_intents', { p_limit: 30, p_offset: offset, p_status: status }],
      reports: ['muvora_admin_list_reports', { p_limit: 30, p_offset: offset, p_status: status }],
      support: ['muvora_admin_list_support_tickets', { p_limit: 30, p_offset: offset, p_status: status }],
      wallet: ['muvora_admin_list_wallet_accounts', { p_limit: 30, p_offset: offset, p_status: status }],
      walletTransactions: ['muvora_admin_list_wallet_transactions', { p_limit: 30, p_offset: offset, p_status: status }],
      events: ['muvora_admin_list_app_events', { p_limit: 30, p_offset: offset, p_user_id: null, p_module: null, p_event_name: null }],
      audit: ['muvora_admin_list_audit_logs', { p_limit: 30, p_offset: offset, p_action: null }],
      notifications: ['muvora_admin_list_notifications', { p_limit: 30, p_offset: offset, p_user_id: null, p_is_read: null }],
      webhooks: ['muvora_admin_list_webhook_events', { p_limit: 30, p_offset: offset, p_status: status }]
    };
    const request = requests[section];
    if (!request) return;
    setAdminSection(section);
    setAdminStatusFilter(filter);
    setAdminOffset(offset);
    setAdminSectionLoading(true);
    setAdminSectionError('');
    setAdminRecords([]);
    if (section !== 'support') {
      setAdminSelectedTicketId(null);
      setAdminSupportMessages([]);
      setAdminSupportMessagesError('');
      setAdminSupportReplyDraft('');
    }
    try {
      const { data, error } = await supabase.rpc(request[0], request[1]);
      if (error) throw error;
      const rows = Array.isArray(data) ? data : [];
      setAdminRecords(rows);
      setAdminHasMore(rows.length === 30);
    } catch (error) {
      console.log('Erro ao consultar módulo administrativo:', section, error?.message);
      setAdminSectionError(error?.message || 'Não foi possível consultar este módulo.');
      setAdminHasMore(false);
    } finally {
      setAdminSectionLoading(false);
    }
  }

  function adminAvailableStatusActions(record) {
    const config = {
      reports: {
        id: record.report_id, current: record.status, type: 'moderation_report',
        statuses: ['reviewing', 'resolved', 'rejected', 'pending']
      },
      stores: {
        id: record.store_id, current: record.status, type: 'store',
        statuses: ['active', 'suspended', 'pending']
      },
      campaigns: {
        id: record.campaign_id, current: record.campaign_status, type: 'ad_campaign',
        statuses: ['under_review', 'active', 'paused', 'completed', 'rejected', 'cancelled', 'pending']
      },
      subscriptions: {
        id: record.subscription_id, current: record.subscription_status, type: 'store_subscription',
        statuses: ['active', 'past_due', 'cancelled', 'expired', 'pending']
      }
    }[adminSection];
    if (!config?.id) return [];
    return config.statuses.filter(status => status !== config.current).map(status => ({
      id: config.id, type: config.type, status
    }));
  }

  function adminStatusLabel(status) {
    const labels = {
      pending: 'Pendente', reviewing: 'Em análise', under_review: 'Em revisão',
      active: 'Ativo', paused: 'Pausado', suspended: 'Suspenso',
      open: 'Aberto', in_progress: 'Em atendimento', waiting_user: 'Aguardando cliente',
      resolved: 'Resolvido', closed: 'Encerrado', rejected: 'Rejeitado', completed: 'Concluído',
      cancelled: 'Cancelado', past_due: 'Pagamento atrasado', expired: 'Expirado'
    };
    return labels[status] || status;
  }

  function confirmAdminStatusChange(action) {
    if (!adminAuthorized || !action?.id || adminActionLoadingId) return;
    const isPaidRequired = action.status === 'active' &&
      ((action.type === 'ad_campaign' && adminRecords.find(r => r.campaign_id === action.id)?.payment_status !== 'paid') ||
       (action.type === 'store_subscription' && adminRecords.find(r => r.subscription_id === action.id)?.payment_status !== 'paid'));
    setAdminPendingAction({
      ...action,
      requiresPaidConfirmation: isPaidRequired
    });
  }

  async function executeAdminStatusChange(action) {
    if (!adminAuthorized || !action?.id || adminActionLoadingId) return;
    setAdminActionLoadingId(action.id);
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData?.user?.id) throw new Error('Sua sessão expirou. Entre novamente.');
      const { data: isAdmin, error: adminCheckError } = await supabase.rpc('muvora_is_admin');
      if (adminCheckError) throw adminCheckError;
      if (isAdmin !== true) {
        setAdminAuthorized(false);
        setPage('home');
        throw new Error('Acesso administrativo não autorizado.');
      }
      const { error } = await supabase.rpc('muvora_admin_update_status', {
        p_target_type: action.type,
        p_target_id: action.id,
        p_new_status: action.status,
        p_resolution: action.type === 'moderation_report' && ['resolved', 'rejected'].includes(action.status)
          ? 'Analisada pela administração MUVORA.' : null
      });
      if (error) throw error;
      setAdminPendingAction(null);
      Alert.alert('Atualização concluída', 'O status foi atualizado e a operação foi registrada na auditoria.');
      await loadAdminSection(adminSection);
      await loadAdminDashboard();
    } catch (error) {
      Alert.alert('Não foi possível atualizar', error?.message || 'Tente novamente.');
    } finally {
      setAdminActionLoadingId(null);
    }
  }

  function adminSectionLabel(section) {
    const labels = {
      users: 'Usuários', stores: 'Lojas e empresas', campaigns: 'Campanhas MUVORA ADS',
      subscriptions: 'Assinaturas', transactions: 'Transações', paymentIntents: 'Intenções de pagamento',
      reports: 'Denúncias', support: 'Chamados de suporte', wallet: 'Carteiras',
      walletTransactions: 'Movimentações da carteira', events: 'Atividade no aplicativo',
      audit: 'Auditoria administrativa', notifications: 'Notificações', webhooks: 'Webhooks de pagamento'
    };
    return labels[section] || 'Módulo administrativo';
  }

  function adminDisplayValue(value) {
    if (value === null || value === undefined || value === '') return '—';
    if (typeof value === 'object') return JSON.stringify(value);
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
      const date = new Date(value);
      if (!Number.isNaN(date.getTime())) return date.toLocaleString('pt-BR');
    }
    return String(value);
  }

  function formatAdminCurrency(value, currency = 'BRL') {
    const safeCurrency = /^[A-Z]{3}$/.test(String(currency || '')) ? currency : 'BRL';
    return Number(value || 0).toLocaleString('pt-BR', {
      style: 'currency', currency: safeCurrency, maximumFractionDigits: 2
    });
  }

  function adminMetricCard(icon, label, value, hint) {
    return (
      <View style={styles.adminStat} key={label}>
        <Text style={styles.adminMenuIcon}>{icon}</Text>
        <Text style={styles.adminNumber}>{typeof value === 'string' ? value : Number(value || 0).toLocaleString('pt-BR')}</Text>
        <Text style={styles.adminLabel}>{label}</Text>
        {!!hint && <Text style={styles.groupDescription}>{hint}</Text>}
      </View>
    );
  }

  function renderAdmin() {
    const financialTotal = adminFinancial.reduce((sum, row) => sum + Number(row.total_paid || 0), 0);
    const paidCount = adminFinancial.reduce((sum, row) => sum + Number(row.paid_transactions || 0), 0);
    const pendingPayments = adminFinancial.reduce((sum, row) => sum + Number(row.pending_transactions || 0), 0);
    const currency = adminFinancial[0]?.currency || 'BRL';
    return (
      <>
        {header('Central de Controle', 'Painel administrativo exclusivo do CEO')}
        <View style={styles.adminWarning}>
          <Text style={styles.adminWarningTitle}>🔐 Acesso administrativo validado</Text>
          <Text style={styles.noticeText}>Indicadores carregados diretamente do banco de dados MUVORA e protegidos por autorização administrativa.</Text>
        </View>
        <View style={styles.adminActions}>
          <Pressable style={styles.primaryButton} onPress={loadAdminDashboard} disabled={adminLoading}>
            <Text style={styles.primaryButtonText}>{adminLoading ? 'Atualizando...' : '↻ Atualizar indicadores'}</Text>
          </Pressable>
          <Pressable style={styles.secondaryButton} onPress={goHome}>
            <Text style={styles.secondaryButtonText}>Voltar à MUVORA</Text>
          </Pressable>
        </View>
        {!!adminLastUpdated && <Text style={styles.noticeText}>Última atualização: {adminLastUpdated.toLocaleString('pt-BR')}</Text>}
        {!!adminError && (
          <View style={styles.adminWarning}>
            <Text style={styles.adminWarningTitle}>Não foi possível atualizar</Text>
            <Text style={styles.noticeText}>{adminError}</Text>
          </View>
        )}
        <Text style={styles.sectionTitle}>Visão geral da plataforma</Text>
        <View style={styles.adminGrid}>
          {adminMetricCard('👥', 'Usuários cadastrados', adminMetrics.usuarios_total)}
          {adminMetricCard('🏪', 'Lojas e empresas', adminMetrics.lojas_total)}
          {adminMetricCard('🛍️', 'Anúncios publicados', adminMetrics.anuncios_total)}
          {adminMetricCard('🟢', 'Anúncios ativos', adminMetrics.anuncios_ativos)}
          {adminMetricCard('⏳', 'Anúncios pendentes', adminMetrics.anuncios_pendentes)}
          {adminMetricCard('📢', 'Campanhas de anúncios', adminMetrics.campanhas_total)}
          {adminMetricCard('🚀', 'Campanhas ativas', adminMetrics.campanhas_ativas)}
          {adminMetricCard('🕓', 'Campanhas pendentes', adminMetrics.campanhas_pendentes)}
          {adminMetricCard('📄', 'Assinaturas', adminMetrics.assinaturas_total)}
          {adminMetricCard('✅', 'Assinaturas ativas', adminMetrics.assinaturas_ativas)}
          {adminMetricCard('🎫', 'Chamados de suporte', adminMetrics.chamados_total)}
          {adminMetricCard('📬', 'Chamados abertos', adminMetrics.chamados_abertos)}
          {adminMetricCard('🚩', 'Denúncias recebidas', adminMetrics.denuncias_total)}
          {adminMetricCard('⚠️', 'Denúncias pendentes', adminMetrics.denuncias_pendentes)}
        </View>
        <Text style={styles.sectionTitle}>Financeiro — dados do banco</Text>
        <View style={styles.adminGrid}>
          {adminMetricCard('💳', 'Transações registradas', adminFinancial.reduce((n, row) => n + Number(row.total_transactions || 0), 0))}
          {adminMetricCard('✔️', 'Pagamentos confirmados', paidCount)}
          {adminMetricCard('⌛', 'Pagamentos pendentes', pendingPayments)}
          {adminMetricCard('💰', 'Total efetivamente pago', formatAdminCurrency(financialTotal, currency))}
        </View>
        {adminFinancial.length ? adminFinancial.map((row, index) => (
          <View style={styles.adminAdCard} key={row.currency || index}>
            <Text style={styles.groupName}>Resumo em {row.currency || 'BRL'}</Text>
            <Text style={styles.orderInfo}>Receita de campanhas: {formatAdminCurrency(row.ads_revenue, row.currency)}</Text>
            <Text style={styles.orderInfo}>Receita de assinaturas: {formatAdminCurrency(row.subscriptions_revenue, row.currency)}</Text>
            <Text style={styles.orderInfo}>Outras receitas: {formatAdminCurrency(row.other_revenue, row.currency)}</Text>
            <Text style={styles.orderInfo}>Falhas/rejeições: {Number(row.failed_transactions || 0).toLocaleString('pt-BR')}</Text>
            <Text style={styles.orderInfo}>Canceladas: {Number(row.cancelled_transactions || 0).toLocaleString('pt-BR')}</Text>
          </View>
        )) : <Text style={styles.noticeText}>Ainda não há transações para apresentar no resumo financeiro.</Text>}
        <Text style={styles.noticeText}>Somente transações marcadas como pagas entram na receita recebida. Pedidos demonstrativos e pagamentos pendentes não são contabilizados como receita.</Text>
        <Text style={styles.sectionTitle}>Operações dos módulos</Text>
        <View style={styles.adminGrid}>
          {adminMetricCard('🛵', 'Pedidos de delivery', adminOperations.delivery_pedidos_total)}
          {adminMetricCard('⏳', 'Delivery pendente', adminOperations.delivery_pedidos_pendentes)}
          {adminMetricCard('📦', 'Delivery concluído', adminOperations.delivery_pedidos_concluidos)}
          {adminMetricCard('✈️', 'Reservas de viagens', adminOperations.viagens_reservas_total)}
          {adminMetricCard('⌛', 'Reservas pendentes', adminOperations.viagens_reservas_pendentes)}
          {adminMetricCard('🟢', 'Reservas confirmadas', adminOperations.viagens_reservas_confirmadas)}
          {adminMetricCard('📰', 'Publicações na comunidade', adminOperations.comunidade_publicacoes_total)}
          {adminMetricCard('💬', 'Comentários', adminOperations.comunidade_comentarios_total)}
          {adminMetricCard('❤️', 'Curtidas', adminOperations.comunidade_curtidas_total)}
        </View>
        <Text style={styles.sectionTitle}>Gerenciamento por módulo</Text>
        <Text style={styles.noticeText}>Consultas administrativas protegidas. Selecione uma área para carregar os registros mais recentes.</Text>
        <View style={styles.adminGrid}>
          {[
            ['users', '👥', 'Usuários'], ['stores', '🏪', 'Lojas/empresas'],
            ['campaigns', '📢', 'Campanhas ADS'], ['subscriptions', '📄', 'Assinaturas'],
            ['transactions', '💳', 'Transações'], ['paymentIntents', '🧾', 'Intenções de pagamento'],
            ['reports', '🚩', 'Denúncias'], ['support', '🎫', 'Suporte'],
            ['wallet', '👛', 'Carteiras'], ['walletTransactions', '💸', 'Movimentações'],
            ['events', '📱', 'Atividade no app'], ['audit', '🛡️', 'Auditoria'],
            ['notifications', '🔔', 'Notificações'], ['webhooks', '🔗', 'Webhooks']
          ].map(([key, icon, label]) => (
            <Pressable key={key} style={[styles.adminStat, adminSection === key ? { borderColor: C.green, borderWidth: 2 } : null]} onPress={() => loadAdminSection(key)} disabled={adminSectionLoading}>
              <Text style={styles.adminMenuIcon}>{icon}</Text>
              <Text style={styles.adminLabel}>{label}</Text>
              <Text style={styles.groupDescription}>{adminSection === key ? 'Selecionado' : 'Consultar registros'}</Text>
            </Pressable>
          ))}
        </View>
        {!!adminSection && (
          <>
            <Text style={styles.sectionTitle}>{adminSectionLabel(adminSection)}</Text>
            {['stores', 'campaigns', 'subscriptions', 'transactions', 'paymentIntents', 'reports', 'support', 'wallet', 'walletTransactions', 'webhooks'].includes(adminSection) && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 10 }}>
                {['all', 'pending', 'open', 'in_progress', 'waiting_user', 'active', 'reviewing', 'resolved', 'closed', 'rejected', 'suspended', 'paid', 'failed', 'cancelled'].map(status => (
                  <Pressable key={status} onPress={() => loadAdminSection(adminSection, { offset: 0, filter: status })} disabled={adminSectionLoading} style={{ paddingVertical: 7, paddingHorizontal: 10, borderRadius: 16, borderWidth: 1, borderColor: adminStatusFilter === status ? C.green : C.border, backgroundColor: adminStatusFilter === status ? C.darkGreen : C.card }}>
                    <Text style={{ color: C.white, fontSize: 11, fontWeight: '700' }}>{status === 'all' ? 'Todos' : adminStatusLabel(status)}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            {adminSection === 'support' && (
              <View style={{ marginBottom: 12 }}>
                <TextInput
                  value={adminSupportSearch}
                  onChangeText={setAdminSupportSearch}
                  placeholder="Buscar por assunto, usuário, categoria ou mensagem..."
                  placeholderTextColor={C.muted}
                  style={{ backgroundColor: C.card, color: C.white, borderColor: C.border, borderWidth: 1, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 11, fontSize: 13 }}
                  autoCapitalize="none"
                />
                <Text style={styles.noticeText}>A busca filtra os chamados carregados nesta página. Use os filtros e a paginação para ampliar a consulta.</Text>
                <View style={{ marginTop: 12, padding: 12, backgroundColor: '#14232D', borderRadius: 12, borderWidth: 1, borderColor: C.border }}>
                  <Text style={{ color: C.green, fontSize: 12, fontWeight: '900', marginBottom: 9 }}>Visão rápida desta página</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {adminMetricCard('🎫', 'Chamados carregados', adminRecords.length)}
                    {adminMetricCard('🚨', 'Prioridade urgente/alta', adminRecords.filter(item => ['urgent', 'high'].includes(String(item.priority || '').toLowerCase())).length)}
                    {adminMetricCard('🕓', 'Em aberto', adminRecords.filter(item => ['pending', 'open', 'in_progress', 'in progress', 'awaiting_response', 'awaiting response'].includes(String(item.ticket_status || item.status || '').toLowerCase())).length)}
                    {adminMetricCard('✅', 'Resolvidos/fechados', adminRecords.filter(item => ['resolved', 'closed', 'completed'].includes(String(item.ticket_status || item.status || '').toLowerCase())).length)}
                  </View>
                  <Text style={styles.noticeText}>Os números acima consideram somente os chamados carregados nesta página, respeitando o filtro de status atual.</Text>
                </View>
              </View>
            )}
            <Text style={styles.noticeText}>Exibindo até 30 registros por página. Use a navegação para consultar os próximos.</Text>
            {adminSectionLoading ? <Text style={styles.noticeText}>Carregando registros...</Text> : null}
            {!!adminSectionError ? <Text style={styles.noticeText}>{adminSectionError}</Text> : null}
            {!adminSectionLoading && !adminSectionError && adminRecords.length === 0 ? <Text style={styles.noticeText}>Nenhum registro encontrado nesta consulta.</Text> : null}
            {adminSection === 'support' && !adminSectionLoading && !adminSectionError && adminRecords.length > 0 &&
              !adminRecords.some(record => normalizeComparisonText([record.subject, record.description, record.user_name, record.category, record.priority, record.ticket_status].join(' ')).includes(normalizeComparisonText(adminSupportSearch))) &&
              normalizeComparisonText(adminSupportSearch).length > 0 ? <Text style={styles.noticeText}>Nenhum chamado corresponde à busca nesta página.</Text> : null}
            {(adminSection === 'support'
              ? adminRecords
                  .filter(record => normalizeComparisonText([record.subject, record.description, record.user_name, record.category, record.priority, record.ticket_status].join(' ')).includes(normalizeComparisonText(adminSupportSearch)))
                  .sort((a, b) => {
                    const rank = value => ({ urgent: 0, high: 1, medium: 2, normal: 2, low: 3 }[String(value || '').toLowerCase()] ?? 4);
                    return rank(a.priority) - rank(b.priority) || new Date(b.updated_at || b.created_at || 0) - new Date(a.updated_at || a.created_at || 0);
                  })
              : adminRecords).map((record, index) => (
              <View style={styles.adminAdCard} key={record.id || record.user_id || record.store_id || record.campaign_id || record.transaction_id || record.report_id || record.ticket_id || record.event_id || record.log_id || record.notification_id || index}>
                {adminSection === 'support' ? (
                  <>
                    <Text style={{ color: C.white, fontWeight: '900', fontSize: 15 }}>{record.subject || 'Chamado sem assunto'}</Text>
                    <Text style={styles.orderInfo}>Solicitante: {record.user_name || record.user_id || 'Usuário não identificado'}</Text>
                    <Text style={styles.orderInfo}>Categoria: {record.category || '—'} · Prioridade: {record.priority || '—'}</Text>
                    <Text style={styles.orderInfo}>Status: {adminStatusLabel(record.ticket_status || record.status || 'pending')}</Text>
                    <Text style={styles.orderInfo}>Criado: {adminDisplayValue(record.created_at)} · Atualizado: {adminDisplayValue(record.updated_at)}</Text>
                    {!!record.description ? <Text style={{ color: C.white, fontSize: 12, lineHeight: 18, marginTop: 8 }}>{record.description}</Text> : null}
                  </>
                ) : Object.entries(record).slice(0, 9).map(([key, value]) => (
                  <Text style={styles.orderInfo} key={key}>{key.replace(/_/g, ' ')}: {adminDisplayValue(value)}</Text>
                ))}
                {adminSection === 'support' && !!record.ticket_id && (
                  <View style={{ marginTop: 12 }}>
                    <Pressable
                      onPress={() => loadAdminSupportMessages(record.ticket_id)}
                      disabled={adminSupportMessagesLoading}
                      style={{ alignSelf: 'flex-start', backgroundColor: C.darkGreen, borderColor: C.green, borderWidth: 1, borderRadius: 9, paddingVertical: 10, paddingHorizontal: 13, opacity: adminSupportMessagesLoading ? 0.6 : 1 }}
                    >
                      <Text style={{ color: C.white, fontWeight: '800', fontSize: 12 }}>
                        {adminSelectedTicketId === record.ticket_id ? 'Fechar conversa' : 'Ver conversa e mensagens'}
                      </Text>
                    </Pressable>
                    {adminSelectedTicketId === record.ticket_id && (
                      <View style={{ marginTop: 10, padding: 12, borderRadius: 12, backgroundColor: '#14232D', borderWidth: 1, borderColor: C.border }}>
                        <Text style={{ color: C.green, fontWeight: '900', marginBottom: 10 }}>Histórico do chamado</Text>
                        {adminSupportMessagesLoading ? <Text style={styles.noticeText}>Carregando mensagens...</Text> : null}
                        {!!adminSupportMessagesError ? <Text style={styles.noticeText}>{adminSupportMessagesError}</Text> : null}
                        {!adminSupportMessagesLoading && !adminSupportMessagesError && adminSupportMessages.length === 0 ? (
                          <Text style={styles.noticeText}>Este chamado ainda não possui mensagens registradas.</Text>
                        ) : null}
                        {adminSupportMessages.map((message, messageIndex) => (
                          <View key={message.message_id || messageIndex} style={{ padding: 11, marginBottom: 8, borderRadius: 10, backgroundColor: message.is_staff ? '#193B3A' : C.card, borderWidth: 1, borderColor: message.is_staff ? C.green : C.border }}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                              <Text style={{ color: message.is_staff ? C.green : C.white, fontSize: 11, fontWeight: '900' }}>
                                {message.sender_name || (message.is_staff ? 'Equipe MUVORA' : 'Usuário')}
                                {message.is_staff ? ' · Equipe' : ' · Cliente'}
                              </Text>
                              <Text style={styles.orderInfo}>{adminDisplayValue(message.created_at)}</Text>
                            </View>
                            <Text style={{ color: C.white, fontSize: 12, lineHeight: 19, marginTop: 7 }}>{message.message || 'Mensagem sem conteúdo.'}</Text>
                          </View>
                        ))}
                        <>Atualize a conversa e responda diretamente ao cliente.
                         <Pressable onPress={() => refreshAdminSupportMessages(record.ticket_id)} disabled={adminSupportMessagesLoading} style={{ alignSelf: 'flex-start', marginTop: 8, paddingVertical: 8, paddingHorizontal: 11, borderRadius: 8, borderWidth: 1, borderColor: C.border }}>
                           <Text style={{ color: C.white, fontWeight: '700', fontSize: 11 }}>{adminSupportMessagesLoading ? 'Atualizando...' : 'Atualizar conversa'}</Text>
                         </Pressable>
                         <TextInput value={adminSupportReplyDraft} onChangeText={setAdminSupportReplyDraft} placeholder="Escreva uma resposta para o cliente..." placeholderTextColor={C.muted} multiline maxLength={5000}
                           editable={!adminSupportReplySending && !['resolved', 'closed'].includes(String(record.ticket_status || '').toLowerCase())}
                           style={{ minHeight: 88, marginTop: 12, padding: 11, borderRadius: 9, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, color: C.white, textAlignVertical: 'top', fontSize: 13 }} />
                         <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 7 }}>
                           <Text style={styles.noticeText}>{adminSupportReplyDraft.length}/5000 caracteres</Text>
                           <Pressable onPress={() => sendAdminSupportReply(record.ticket_id)} disabled={adminSupportReplySending || !adminSupportReplyDraft.trim() || ['resolved', 'closed'].includes(String(record.ticket_status || '').toLowerCase())} style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 9, backgroundColor: C.green, opacity: adminSupportReplySending || !adminSupportReplyDraft.trim() || ['resolved', 'closed'].includes(String(record.ticket_status || '').toLowerCase()) ? 0.5 : 1 }}>
                             <Text style={{ color: '#101820', fontWeight: '900', fontSize: 12 }}>{adminSupportReplySending ? 'Enviando...' : 'Enviar resposta'}</Text>
                           </Pressable>
                         </View>
                         {['resolved', 'closed'].includes(String(record.ticket_status || '').toLowerCase()) ? <Text style={styles.noticeText}>Este chamado está encerrado. Altere o status para reabrir antes de responder.</Text> : null}</>
                      </View>
                    )}
                  </View>
                )}
                {adminSection === 'support' && !!record.ticket_id && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 11 }}>
                    {['open', 'in_progress', 'waiting_user', 'resolved', 'closed'].filter(status => status !== String(record.ticket_status || '').toLowerCase()).map(status => (
                      <Pressable key={status} onPress={() => setAdminPendingAction({ id: record.ticket_id, status, kind: 'support' })} disabled={!!adminActionLoadingId} style={{ paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: C.green, backgroundColor: C.darkGreen }}>
                        <Text style={{ color: C.white, fontSize: 11, fontWeight: '800' }}>{adminStatusLabel(status)}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
                {adminPendingAction?.id === (record.report_id || record.store_id || record.campaign_id || record.subscription_id || record.ticket_id) && (
                  <View style={{ marginTop: 12, padding: 12, backgroundColor: '#243640', borderColor: C.gold, borderWidth: 1, borderRadius: 10 }}>
                    <Text style={{ color: C.white, fontWeight: '700', marginBottom: 6 }}>Confirmar alteração para: {adminStatusLabel(adminPendingAction.status)}</Text>
                    <Text style={styles.orderInfo}>
                      {adminPendingAction.kind === 'support' ? 'A alteração será registrada na auditoria administrativa.' : adminPendingAction.requiresPaidConfirmation
                        ? 'A ativação só será aceita se o pagamento estiver confirmado.'
                        : 'Esta ação será registrada na auditoria administrativa.'}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                      <Pressable onPress={() => setAdminPendingAction(null)} disabled={!!adminActionLoadingId} style={{ padding: 10, borderRadius: 8, backgroundColor: C.card }}>
                        <Text style={{ color: C.white, fontWeight: '700' }}>Voltar</Text>
                      </Pressable>
                      <Pressable onPress={() => adminPendingAction.kind === 'support' ? executeAdminSupportStatusChange(adminPendingAction) : executeAdminStatusChange(adminPendingAction)} disabled={!!adminActionLoadingId} style={{ padding: 10, borderRadius: 8, backgroundColor: C.green }}>
                        <Text style={{ color: '#101820', fontWeight: '800' }}>{adminActionLoadingId === adminPendingAction.id ? 'Salvando...' : 'Confirmar alteração'}</Text>
                      </Pressable>
                    </View>
                  </View>
                )}
                {adminAvailableStatusActions(record).length > 0 && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10, gap: 8 }}>
                    {adminAvailableStatusActions(record).map(action => (
                      <Pressable
                        key={action.status}
                        onPress={() => confirmAdminStatusChange(action)}
                        disabled={!!adminActionLoadingId}
                        style={{ backgroundColor: C.darkGreen, borderColor: C.green, borderWidth: 1, borderRadius: 9, paddingVertical: 9, paddingHorizontal: 12, opacity: adminActionLoadingId === action.id ? 0.55 : 1 }}
                      >
                        <Text style={{ color: C.white, fontWeight: '700', fontSize: 12 }}>
                          {adminActionLoadingId === action.id ? 'Salvando...' : adminStatusLabel(action.status)}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}
                {['campaigns', 'subscriptions'].includes(adminSection) &&
                  (record.payment_status !== 'paid') ? (
                    <Text style={[styles.noticeText, { marginTop: 8 }]}>Ativação bloqueada até a confirmação do pagamento.</Text>
                  ) : null}
              </View>
            ))}
          </>
        )}

        <Text style={styles.sectionTitle}>Status dos dados</Text>
        <View style={styles.adminAdCard}>
          <Text style={styles.groupName}>Conexão administrativa</Text>
          <Text style={styles.orderInfo}>Autorização: {adminAuthorized ? 'Validada' : 'Não validada'}</Text>
          <Text style={styles.orderInfo}>Origem dos indicadores: Supabase</Text>
          <Text style={styles.orderInfo}>Atualização: manual pelo botão acima</Text>
          <Text style={styles.orderInfo}>Gerenciamento de alterações: será habilitado por módulo após validação individual.</Text>
        </View>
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
      const filePath = `${authUser.id}/avatar-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from('muvora-profile-photos')
        .upload(filePath, imageBytes.buffer, { contentType: mimeType, upsert: false });
      if (uploadError) throw uploadError;
      const { data: publicData } = supabase.storage
        .from('muvora-profile-photos').getPublicUrl(filePath);
      const avatarUrl = `${publicData.publicUrl}?v=${Date.now()}`;
      const previousAvatarUrl = profileData.avatar_url || '';
      const { error: saveError } = await supabase.from('profiles').upsert({
        id: authUser.id, full_name: profileData.full_name || '',
        phone: profileData.phone || '', avatar_url: avatarUrl
      }, { onConflict: 'id' });
      if (saveError) {
        await supabase.storage.from('muvora-profile-photos').remove([filePath]).catch(() => {});
        throw saveError;
      }
      setProfileData(old => ({ ...old, avatar_url: avatarUrl }));
      const bucketMarker = '/muvora-profile-photos/';
      const markerIndex = previousAvatarUrl.indexOf(bucketMarker);
      if (markerIndex >= 0) {
        const previousPath = decodeURIComponent(previousAvatarUrl.slice(markerIndex + bucketMarker.length).split('?')[0]);
        if (previousPath.startsWith(`${authUser.id}/`) && previousPath !== filePath) {
          const { error: removeError } = await supabase.storage
            .from('muvora-profile-photos').remove([previousPath]);
          if (removeError) console.warn('Não foi possível remover a foto de perfil anterior:', removeError.message);
        }
      }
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

  async function handleAccountPasswordUpdate() {
    if (authNewPassword.length < 6) {
      setAuthFeedback({ type: 'error', title: 'Senha muito curta', message: 'A nova senha precisa ter pelo menos 6 caracteres.' });
      return;
    }
    if (authNewPassword !== authConfirmPassword) {
      setAuthFeedback({ type: 'error', title: 'Senhas diferentes', message: 'Digite a mesma senha nos dois campos.' });
      return;
    }
    try {
      setAuthLoading(true);
      setAuthFeedback(null);
      const { data: updatedData, error } = await supabase.auth.updateUser({ password: authNewPassword });
      if (error) throw error;
      if (!updatedData?.user?.id) throw new Error('O servidor não confirmou a atualização da senha. Tente novamente.');
      const { data: verifiedData, error: verifyError } = await supabase.auth.getUser();
      if (verifyError || verifiedData?.user?.id !== updatedData.user.id) {
        throw new Error('Não foi possível confirmar a nova senha. O acesso continuará bloqueado.');
      }
      setAuthUser(updatedData.user);
      await AsyncStorage.setItem(PASSWORD_RECOVERY_STORAGE_KEY, 'completed').catch(error =>
        console.log('Não foi possível marcar a recuperação como concluída:', error?.message)
      );
      await AsyncStorage.removeItem(PASSWORD_RECOVERY_STORAGE_KEY).catch(error =>
        console.log('Não foi possível limpar o estado da recuperação:', error?.message)
      );
      setAuthNewPassword('');
      setAuthConfirmPassword('');
      passwordRecoveryPending.current = false;
      passwordRecoveryCompleted.current = true;
      setAuthFeedback({
        type: 'success',
        title: 'Senha alterada com sucesso!',
        message: 'Sua senha da MUVORA foi atualizada. Agora você já pode continuar usando sua conta com a nova senha.'
      });
    } catch (error) {
      setAuthFeedback({
        type: 'error',
        title: 'Não foi possível alterar a senha',
        message: error?.message || 'Solicite um novo link de recuperação e tente novamente.'
      });
    } finally {
      setAuthLoading(false);
    }
  }

  async function cancelPasswordRecoveryAutomatically() {
    if (!passwordRecoveryPending.current || passwordRecoveryCompleted.current) return;

    setAuthLoading(true);
    try {
      // O acesso só é liberado depois que a sessão temporária for realmente encerrada.
      const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
      if (signOutError) throw signOutError;

      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (sessionData?.session) {
        throw new Error('A sessão temporária ainda está ativa. Tente sair novamente.');
      }

      await AsyncStorage.setItem(PASSWORD_RECOVERY_STORAGE_KEY, 'completed');
      await AsyncStorage.removeItem(PASSWORD_RECOVERY_STORAGE_KEY);
      passwordRecoveryPending.current = false;
      passwordRecoveryCompleted.current = false;
      setAuthUser(null);
      setAuthNewPassword('');
      setAuthConfirmPassword('');
      setAuthFeedback(null);
      setPatternLocked(false);
      setAuthPassword('');
      setAuthMode('login');
      setPage('login');

      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } catch (error) {
      // Falha fechada: mantém a recuperação pendente e não libera a área autenticada.
      passwordRecoveryPending.current = true;
      setPage('resetPassword');
      setAuthFeedback({
        type: 'error',
        title: 'Não foi possível cancelar a recuperação',
        message: 'A sessão temporária não foi encerrada. Por segurança, o acesso continua bloqueado. Tente voltar novamente.'
      });
      console.log('Encerramento da recuperação abandonada:', error?.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function renderAccountPasswordReset() {
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={{ padding: 22, flexGrow: 1, justifyContent: 'center' }}>
          <Text style={{ color: C.green, fontSize: 11, fontWeight: '900', letterSpacing: 1 }}>SEGURANÇA DA CONTA</Text>
          <Text style={[styles.pageTitle, { marginTop: 12 }]}>Criar nova senha</Text>
          <Text style={[styles.subtitle, { marginTop: 10, marginBottom: 22 }]}>
            Escolha uma nova senha para recuperar o acesso à sua conta MUVORA.
          </Text>

          {authFeedback && (
            <View style={{
              backgroundColor: authFeedback.type === 'success' ? '#173D36' : '#492B32',
              borderWidth: 1,
              borderColor: authFeedback.type === 'success' ? C.green : '#D66A78',
              borderRadius: 13,
              padding: 15,
              marginBottom: 18
            }}>
              <Text style={{ color: authFeedback.type === 'success' ? C.green : '#FF9EAA', fontWeight: '900', fontSize: 14, marginBottom: 6 }}>
                {authFeedback.type === 'success' ? '✓ ' : '⚠ '}{authFeedback.title}
              </Text>
              <Text style={{ color: C.white, fontSize: 12, lineHeight: 19 }}>{authFeedback.message}</Text>
            </View>
          )}

          {passwordRecoveryCompleted.current === true && authFeedback?.type === 'success' && authFeedback?.title === 'Senha alterada com sucesso!' ? (
            <Pressable style={styles.primaryButton} onPress={() => { setAuthFeedback(null); setPage('home'); setActiveTab('Início'); }}>
              <Text style={styles.primaryButtonText}>CONTINUAR PARA A MUVORA</Text>
            </Pressable>
          ) : (
            <>
              <Text style={styles.fieldLabel}>Nova senha</Text>
              <TextInput
                style={styles.input}
                value={authNewPassword}
                onChangeText={value => { setAuthNewPassword(value); if (authFeedback) setAuthFeedback(null); }}
                placeholder="Digite a nova senha"
                placeholderTextColor={C.muted}
                secureTextEntry
                autoCapitalize="none"
              />
              <Text style={styles.fieldLabel}>Confirmar nova senha</Text>
              <TextInput
                style={styles.input}
                value={authConfirmPassword}
                onChangeText={value => { setAuthConfirmPassword(value); if (authFeedback) setAuthFeedback(null); }}
                placeholder="Digite novamente a nova senha"
                placeholderTextColor={C.muted}
                secureTextEntry
                autoCapitalize="none"
              />
              <Pressable style={styles.primaryButton} onPress={handleAccountPasswordUpdate} disabled={authLoading}>
                <Text style={styles.primaryButtonText}>{authLoading ? 'SALVANDO...' : 'SALVAR NOVA SENHA'}</Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  function renderSecurity() {
    return (
      <>
        {header('Segurança e biometria', 'Proteja o acesso à sua conta MUVORA')}
        <View style={styles.profileBox}>
          <Text style={{ color: C.white, fontSize: 16, fontWeight: 'bold', marginBottom: 10 }}>🔐 Acesso com passkey</Text>
          <Text style={{ color: C.muted, lineHeight: 22 }}>
            Use a digital, reconhecimento facial ou PIN do próprio aparelho para entrar. A MUVORA não recebe nem armazena sua impressão digital ou imagem facial.
          </Text>
        </View>
        {!supportsPasskeys() ? (
          <Text style={{ color: C.muted, lineHeight: 22, marginBottom: 16 }}>
            Para cadastrar uma passkey, abra a MUVORA em um navegador compatível com WebAuthn, usando HTTPS.
          </Text>
        ) : (
          <Pressable
            onPress={handleRegisterPasskey}
            disabled={passkeyBusy}
            style={{ backgroundColor: C.green, padding: 16, borderRadius: 12, alignItems: 'center', marginBottom: 18, opacity: passkeyBusy ? 0.6 : 1 }}
          >
            <Text style={{ color: C.bg, fontWeight: 'bold' }}>{passkeyBusy ? 'AGUARDE...' : '＋ ATIVAR BIOMETRIA NESTE DISPOSITIVO'}</Text>
          </Pressable>
        )}
        <View style={[styles.profileBox, { marginTop: 8 }]}>
          <Text style={{ color: C.white, fontSize: 16, fontWeight: 'bold', marginBottom: 8 }}>🔢 Desbloqueio por padrão</Text>
          <Text style={{ color: C.muted, lineHeight: 21, marginBottom: 10 }}>
            Crie um desenho conectando pelo menos 4 pontos em uma grade 3×3. Ele será usado para desbloquear a sessão salva neste aparelho.
          </Text>
          {patternSetupStage ? (
            <>
              <Text style={{ color: C.green, fontWeight: '700', textAlign: 'center' }}>{patternSetupStage === 'confirm' ? 'Confirme o mesmo desenho' : 'Desenhe seu novo padrão'}</Text>
              {renderPatternGrid(saveUnlockPattern, 'setup')}
              <Pressable onPress={() => { setPatternSetupStage(''); setPatternFirst(''); setPatternDots([]); setPatternMessage(''); }} style={{ padding: 8, alignItems: 'center' }}><Text style={{ color: C.muted }}>Cancelar</Text></Pressable>
            </>
          ) : (
            <Pressable onPress={() => { setPatternDots([]); setPatternFirst(''); setPatternSetupStage('first'); setPatternMessage('Desenhe seu padrão de desbloqueio.'); }} style={{ backgroundColor: C.green, padding: 14, borderRadius: 11, alignItems: 'center' }}>
              <Text style={{ color: C.bg, fontWeight: '900' }}>＋ CONFIGURAR PADRÃO 3×3</Text>
            </Pressable>
          )}
          {!!patternMessage && <Text style={{ color: C.green, marginTop: 10, textAlign: 'center' }}>{patternMessage}</Text>}
          {Platform.OS === 'web' && typeof localStorage !== 'undefined' && !!localStorage.getItem('muvora_pattern_v1') && (
            <Pressable onPress={disableUnlockPattern} style={{ padding: 12, alignItems: 'center' }}><Text style={{ color: '#FF8D8D', fontWeight: '700' }}>Desativar padrão neste dispositivo</Text></Pressable>
          )}
        </View>
        <Text style={styles.sectionTitle}>Dispositivos cadastrados</Text>
        {passkeysLoading ? (
          <Text style={{ color: C.muted }}>Carregando dispositivos...</Text>
        ) : passkeys.length === 0 ? (
          <Text style={{ color: C.muted, marginBottom: 16 }}>Nenhuma passkey cadastrada nesta conta.</Text>
        ) : passkeys.map(item => (
          <View key={item.id} style={[styles.groupCard, { alignItems: 'center' }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.groupName}>{item.friendly_name || 'Dispositivo com passkey'}</Text>
              <Text style={styles.groupDescription}>Adicionada em {item.created_at ? new Date(item.created_at).toLocaleDateString('pt-BR') : 'data não informada'}</Text>
            </View>
            <Pressable onPress={() => handleDeletePasskey(item)} disabled={passkeyBusy} style={{ padding: 10 }}>
              <Text style={{ color: '#FF7B7B', fontWeight: 'bold' }}>Remover</Text>
            </Pressable>
          </View>
        ))}
        <Pressable style={styles.secondaryButton} onPress={loadPasskeys} disabled={passkeysLoading}>
          <Text style={styles.secondaryButtonText}>Atualizar dispositivos</Text>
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
          { name: 'Segurança e biometria', page: 'security' },
          { name: 'Configurações', page: 'editProfile' },
          { name: 'Ajuda e suporte', page: null }
        ].map(item => (
          <Pressable
            key={item.name}
            style={styles.groupCard}
            onPress={() => {
              if (item.page === 'security') {
                setPage('security');
                loadPasskeys();
              } else if (item.page) setPage(item.page);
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

  async function openBusinessHub() {
    setPage('businessHub');
    try {
      const { data, error } = await supabase
        .from('stores')
        .select('id,name,business_type,city,state,status,created_at')
        .eq('owner_id', authUser.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setMyBusinesses(data || []);
    } catch (error) {
      Alert.alert('Não foi possível carregar', error.message || 'Tente novamente.');
    }
  }

  function updateBusinessForm(field, value) {
    setBusinessForm(current => ({ ...current, [field]: value }));
  }

  async function getBusinessRegistrationLocation() {
    setIsGettingBusinessLocation(true);
    try {
      // Mesmo fluxo já utilizado no Marketplace: GPS do aparelho + geocodificação reversa.
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        throw new Error('Autorize a localização no navegador ou aparelho para preencher o endereço automaticamente.');
      }

      let position = null;
      try {
        position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
          mayShowUserSettingsDialog: true
        });
      } catch (highAccuracyError) {
        position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
          mayShowUserSettingsDialog: true
        });
      }

      const coords = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude
      };

      const normalizePlace = (address = {}) => ({
        street: address.street || address.road || address.pedestrian || address.residential || address.name || '',
        streetNumber: address.streetNumber || address.house_number || address.housenumber || '',
        postalCode: address.postalCode || address.postcode || '',
        district: address.district || address.neighbourhood || address.neighborhood || address.suburb || address.quarter || address.locality || '',
        city: address.city || address.town || address.village || address.municipality || address.county || address.subregion || '',
        region: address.region || address.state || address.state_district || '',
        formattedAddress: address.formattedAddress || address.display_name || ''
      });

      let place = null;
      try {
        const nativePlaces = await Location.reverseGeocodeAsync(coords);
        if (nativePlaces?.[0]) {
          const candidate = normalizePlace(nativePlaces[0]);
          if (candidate.street || candidate.city || candidate.district) place = candidate;
        }
      } catch (nativeGeocodeError) {
        // Se o serviço nativo não retornar endereço, tenta os mesmos provedores do Marketplace.
      }

      const hasUsefulAddress = value =>
        Boolean(value && (value.street || value.city || value.district || value.postalCode));

      if (!hasUsefulAddress(place) || !place.city || !place.region) {
        const providers = [
          async () => {
            const url = new URL('https://photon.komoot.io/reverse');
            url.searchParams.set('lat', String(coords.latitude));
            url.searchParams.set('lon', String(coords.longitude));
            url.searchParams.set('lang', 'pt');
            const response = await fetch(url.toString());
            if (!response.ok) throw new Error('Photon indisponível');
            const data = await response.json();
            const p = data?.features?.[0]?.properties;
            if (!p) return null;
            return normalizePlace({
              street: p.street || p.name,
              streetNumber: p.housenumber,
              postalCode: p.postcode,
              district: p.district || p.suburb || p.locality,
              city: p.city || p.town || p.village || p.county,
              region: p.state,
              formattedAddress: [
                p.name, p.housenumber, p.street, p.district || p.suburb,
                p.city || p.town || p.village, p.state, p.postcode, p.country
              ].filter(Boolean).join(', ')
            });
          },
          async () => {
            const url = new URL('https://nominatim.openstreetmap.org/reverse');
            url.searchParams.set('format', 'jsonv2');
            url.searchParams.set('lat', String(coords.latitude));
            url.searchParams.set('lon', String(coords.longitude));
            url.searchParams.set('addressdetails', '1');
            url.searchParams.set('accept-language', 'pt-BR');
            const response = await fetch(url.toString(), {
              headers: { Accept: 'application/json' }
            });
            if (!response.ok) throw new Error('Nominatim indisponível');
            const data = await response.json();
            if (!data?.address) return null;
            return normalizePlace({
              ...data.address,
              formattedAddress: data.display_name
            });
          }
        ];

        for (const getProviderPlace of providers) {
          try {
            const candidate = await getProviderPlace();
            if (hasUsefulAddress(candidate)) {
              if (!place) place = candidate;
              else {
                place = Object.fromEntries(
                  Object.keys(candidate).map(key => [
                    key, place[key] || candidate[key] || ''
                  ])
                );
              }
              if (place.street && place.city && place.region) break;
            }
          } catch (providerError) {
            // Tenta o próximo serviço de mapas.
          }
        }
      }

      if (!hasUsefulAddress(place)) {
        throw new Error('As coordenadas foram localizadas, mas não foi possível identificar o endereço. Você pode preencher os campos manualmente.');
      }

      const formattedAddress = String(place.formattedAddress || '').trim();
      const formattedParts = formattedAddress.split(',').map(part => part.trim()).filter(Boolean);
      const formattedNumber = formattedParts.slice(1)
        .map(part => part.match(/^(\d+[A-Za-z]?)\\b/)?.[1] || '')
        .find(Boolean) || '';
      const formattedZip = formattedAddress.match(/\\b\d{5}-?\d{3}\\b/)?.[0] || '';

      const found = {
        street_address: String(place.street || formattedParts[0] || '').trim(),
        address_number: String(place.streetNumber || formattedNumber || '').trim(),
        postal_code: String(place.postalCode || formattedZip || '').trim(),
        neighborhood: String(place.district || '').trim(),
        city: String(place.city || '').trim(),
        state: String(place.region || '').trim()
      };

      setBusinessForm(current => ({
        ...current,
        street_address: current.street_address || found.street_address,
        address_number: current.address_number || found.address_number,
        postal_code: current.postal_code || found.postal_code,
        neighborhood: current.neighborhood || found.neighborhood,
        city: current.city || found.city,
        state: current.state || found.state,
        gps_latitude: coords.latitude,
        gps_longitude: coords.longitude
      }));

      const missing = [
        !found.street_address && 'rua',
        !found.address_number && 'número',
        !found.neighborhood && 'bairro',
        !found.postal_code && 'CEP',
        !found.city && 'cidade',
        !found.state && 'estado'
      ].filter(Boolean);

      Alert.alert(
        missing.length ? 'Localização parcial' : 'Localização encontrada',
        (formattedAddress || 'Endereço identificado pelo GPS.') +
          (missing.length
            ? `\n\nNão foi possível identificar: ${missing.join(', ')}. Complete os campos que faltarem.`
            : '\n\nEndereço preenchido. Confira os dados antes de cadastrar.')
      );
    } catch (error) {
      Alert.alert('Não foi possível localizar', error?.message || 'Ative o GPS e tente novamente.');
    } finally {
      setIsGettingBusinessLocation(false);
    }
  }

  async function handleCreateBusiness() {
    if (!businessForm.name.trim()) {
      Alert.alert('Informe o nome', 'Digite o nome da empresa ou do seu negócio.');
      return;
    }
    if (!businessForm.city.trim() || !businessForm.state.trim()) {
      Alert.alert('Informe a localização', 'Preencha cidade e estado para continuar.');
      return;
    }
    setBusinessSaving(true);
    try {
      const { data, error } = await supabase
        .from('stores')
        .insert({
          owner_id: authUser.id,
          name: businessForm.name.trim(),
          business_type: businessForm.business_type,
          contact_phone: businessForm.contact_phone.trim() || null,
          street_address: businessForm.street_address.trim() || null,
          address_number: businessForm.address_number.trim() || null,
          neighborhood: businessForm.neighborhood.trim() || null,
          postal_code: businessForm.postal_code.trim() || null,
          gps_latitude: businessForm.gps_latitude,
          gps_longitude: businessForm.gps_longitude,
          timezone: (() => {
            try {
              return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Porto_Velho';
            } catch (error) {
              return 'America/Porto_Velho';
            }
          })(),
          city: businessForm.city.trim(),
          state: businessForm.state.trim().toUpperCase(),
          description: businessForm.description.trim() || null,
          public_slug: businessForm.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Math.random().toString(36).slice(2, 7)
        })
        .select('id,name,business_type,city,state,status,created_at,public_slug,logo_url')
        .single();
      if (error) throw error;
      setSelectedBusiness(data);
      setMyBusinesses(current => [data, ...current]);
      await openBusinessManagement(data);
    } catch (error) {
      Alert.alert('Não foi possível cadastrar', error.message || 'Verifique os dados e tente novamente.');
    } finally {
      setBusinessSaving(false);
    }
  }

  function renderBusinessHub() {
    return (
      <>
        {header('MUVORA Negócios', 'Sua empresa dentro do MUVORA')}
        <View style={styles.banner}>
          <Text style={styles.bannerEyebrow}>UM ESPAÇO PARA CRESCER</Text>
          <Text style={styles.bannerTitle}>Seu negócio, conectado a novos clientes.</Text>
          <Text style={styles.bannerText}>Gerencie serviços, equipe, horários, agendamentos, produtos e estoque sem sair do MUVORA.</Text>
        </View>
        <Text style={styles.sectionTitle}>O que você pode administrar</Text>
        {[
          ['📅', 'Agenda e agendamentos', 'Horários, reservas e disponibilidade.'],
          ['👥', 'Equipe e profissionais', 'Cadastre sua equipe e organize escalas.'],
          ['✂️', 'Serviços e preços', 'Mostre o que oferece e quanto custa.'],
          ['📦', 'Produtos e estoque', 'Acompanhe quantidades e preços.']
        ].map(item => (
          <View key={item[1]} style={styles.groupCard}>
            <Text style={styles.groupIcon}>{item[0]}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.groupName}>{item[1]}</Text>
              <Text style={styles.groupDescription}>{item[2]}</Text>
            </View>
          </View>
        ))}
        <Text style={styles.sectionTitle}>Meus negócios</Text>
        {myBusinesses.length > 0 ? myBusinesses.map(business => (
          <Pressable key={business.id} onPress={() => openBusinessManagement(business)} style={styles.groupCard}>
            <Text style={styles.groupIcon}>🏢</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.groupName}>{business.name}</Text>
              <Text style={styles.groupDescription}>{business.business_type || 'Negócio'} · {business.city || ''}/{business.state || ''}</Text>
            </View>
            <Text style={styles.arrow}>›</Text>
          </Pressable>
        )) : (
          <View style={styles.emptyCategory}>
            <Text style={styles.emptyCategoryIcon}>🏬</Text>
            <Text style={styles.emptyCategoryTitle}>Você ainda não cadastrou um negócio</Text>
            <Text style={styles.emptyCategoryText}>Crie seu espaço para começar a configurar sua empresa.</Text>
          </View>
        )}
        <Pressable style={styles.primaryButton} onPress={() => setPage('businessRegister')}>
          <Text style={styles.primaryButtonText}>＋ Cadastrar meu negócio</Text>
        </Pressable>
      </>
    );
  }

  function renderBusinessRegistration() {
    return (
      <>
        {header('Cadastrar negócio', 'Comece criando o espaço da sua empresa')}
        <View style={{ backgroundColor: C.darkGreen, borderWidth: 1, borderColor: C.green, borderRadius: 15, padding: 15, marginBottom: 14 }}>
          <Text style={{ color: C.white, fontSize: 14, fontWeight: '900', marginBottom: 6 }}>📍 Endereço da empresa</Text>
          <Text style={{ color: '#C1E2DC', fontSize: 11, lineHeight: 17, marginBottom: 12 }}>Use o GPS do aparelho para localizar o endereço e preencher os campos automaticamente.</Text>
          <Pressable disabled={isGettingBusinessLocation} style={[styles.primaryButton, { marginVertical: 0, opacity: isGettingBusinessLocation ? 0.65 : 1 }]} onPress={getBusinessRegistrationLocation}>
            <Text style={styles.primaryButtonText}>{isGettingBusinessLocation ? 'Buscando sua localização...' : '📍 USAR MINHA LOCALIZAÇÃO'}</Text>
          </Pressable>
        </View>
        <Text style={styles.sectionTitle}>Qual é o tipo do seu negócio?</Text>
        <Text style={styles.subtitle}>Escolha a categoria que mais combina com sua atividade.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
          {businessTypes.map(type => (
            <Pressable
              key={type}
              onPress={() => updateBusinessForm('business_type', type)}
              style={{ paddingVertical: 10, paddingHorizontal: 13, borderRadius: 20, borderWidth: 1, borderColor: businessForm.business_type === type ? C.green : C.border, backgroundColor: businessForm.business_type === type ? C.darkGreen : C.card }}
            >
              <Text style={{ color: businessForm.business_type === type ? C.green : C.white, fontSize: 12, fontWeight: '800' }}>{type}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.sectionTitle}>Dados do negócio</Text>
        <Text style={styles.subtitle}>Confira e edite o endereço preenchido automaticamente, se necessário.</Text>
        {[
          ['name', 'Nome da empresa ou profissional', 'Ex.: Barbearia do João'],
          ['contact_phone', 'WhatsApp de contato', '(00) 00000-0000'],
          ['street_address', 'Rua / Avenida', 'Ex.: Avenida Brasil'],
          ['address_number', 'Número / complemento', 'Ex.: 123, sala 2'],
          ['neighborhood', 'Bairro', 'Seu bairro'],
          ['postal_code', 'CEP', '00000-000'],
          ['city', 'Cidade', 'Sua cidade'],
          ['state', 'Estado (UF)', 'Ex.: RO'],
          ['description', 'Descrição (opcional)', 'Conte um pouco sobre seu negócio']
        ].map(field => (
          <TextInput
            key={field[0]}
            value={businessForm[field[0]]}
            onChangeText={value => updateBusinessForm(field[0], value)}
            placeholder={field[1] + ' — ' + field[2]}
            placeholderTextColor="#82909B"
            multiline={field[0] === 'description'}
            style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.border, color: C.white, padding: 15, borderRadius: 12, marginBottom: 11, minHeight: field[0] === 'description' ? 82 : 50, textAlignVertical: field[0] === 'description' ? 'top' : 'center' }}
          />
        ))}
        <Text style={{ color: C.muted, fontSize: 11, lineHeight: 17, marginBottom: 14 }}>Confira o endereço preenchido pelo GPS. Você poderá corrigir os dados e configurar horários, serviços e equipe depois. O cadastro não ativa uma assinatura nem realiza cobrança.</Text>
        <Pressable disabled={businessSaving} style={[styles.primaryButton, { opacity: businessSaving ? 0.6 : 1 }]} onPress={handleCreateBusiness}>
          <Text style={styles.primaryButtonText}>{businessSaving ? 'Salvando...' : 'Criar espaço do meu negócio'}</Text>
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={() => setPage('businessHub')}>
          <Text style={styles.secondaryButtonText}>Voltar</Text>
        </Pressable>
      </>
    );
  }



  function businessAgendaException() {
    return businessExceptions.find(item => item.exception_date === businessAgendaDate && item.is_closed);
  }

  function businessAgendaSlots() {
    const date = businessAgendaDate;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || businessAgendaException()) return [];
    const weekday = new Date(date + 'T12:00:00').getDay();
    const hours = businessHours.find(item => Number(item.weekday) === weekday && !item.staff_id);
    if (!hours || hours.is_day_off || !hours.opens_at || !hours.closes_at) return [];
    const toMinutes = value => {
      const parts = String(value || '').slice(0,5).split(':').map(Number);
      return (parts[0] || 0) * 60 + (parts[1] || 0);
    };
    const open = toMinutes(hours.opens_at);
    const close = toMinutes(hours.closes_at);
    const breakStart = hours.break_starts_at ? toMinutes(hours.break_starts_at) : -1;
    const breakEnd = hours.break_ends_at ? toMinutes(hours.break_ends_at) : -1;
    const result = [];
    // Exibe todos os inícios de horário até o fechamento, mesmo quando
    // o último intervalo de 45 minutos termina parcialmente no fechamento.
    for (let minute = open; minute < close; minute += 45) {
      const endMinute = Math.min(minute + 45, close);
      if (breakStart >= 0 && minute < breakEnd && endMinute > breakStart) continue;
      const hh = String(Math.floor(minute / 60)).padStart(2,'0');
      const mm = String(minute % 60).padStart(2,'0');
      const eh = String(Math.floor(endMinute / 60)).padStart(2,'0');
      const em = String(endMinute % 60).padStart(2,'0');
      const start = new Date(date + 'T' + hh + ':' + mm + ':00').toISOString();
      const end = new Date(date + 'T' + eh + ':' + em + ':00').toISOString();
      const appointment = businessAppointments.find(item => item.status !== 'cancelled' &&
        new Date(item.starts_at) < new Date(end) && new Date(item.ends_at) > new Date(start));
      const block = businessScheduleBlocks.find(item =>
        new Date(item.starts_at) < new Date(end) && new Date(item.ends_at) > new Date(start));
      result.push({ key: date + '-' + hh + mm, label: hh + ':' + mm, start, end, appointment, block });
    }
    return result;
  }

  async function toggleBusinessAgendaBlock(slot) {
    if (!selectedBusiness?.id || slot.appointment) return;
    try {
      if (slot.block) {
        const { error } = await supabase.from('business_schedule_blocks').delete().eq('id', slot.block.id).eq('store_id', selectedBusiness.id);
        if (error) throw error;
        setBusinessScheduleBlocks(items => items.filter(item => item.id !== slot.block.id));
      } else {
        const { data, error } = await supabase.from('business_schedule_blocks').insert({
          store_id: selectedBusiness.id, starts_at: slot.start, ends_at: slot.end
        }).select('*').single();
        if (error) throw error;
        setBusinessScheduleBlocks(items => [...items, data]);
      }
    } catch (error) {
      Alert.alert('Agenda', error.message || 'Não foi possível atualizar o horário.');
    }
  }

  async function closeBusinessAgendaDay() {
    const slots = businessAgendaSlots().filter(slot => !slot.appointment && !slot.block);
    if (!slots.length) return;
    try {
      const rows = slots.map(slot => ({ store_id: selectedBusiness.id, starts_at: slot.start, ends_at: slot.end }));
      const { data, error } = await supabase.from('business_schedule_blocks').insert(rows).select('*');
      if (error) throw error;
      setBusinessScheduleBlocks(items => [...items, ...(data || [])]);
    } catch (error) {
      Alert.alert('Agenda', error.message || 'Não foi possível fechar o dia.');
    }
  }

  async function releaseBusinessAgendaDay() {
    const blocks = businessScheduleBlocks.filter(item => item.starts_at.slice(0,10) === businessAgendaDate);
    if (!blocks.length) return;
    try {
      const ids = blocks.map(item => item.id);
      const { error } = await supabase.from('business_schedule_blocks').delete().in('id', ids).eq('store_id', selectedBusiness.id);
      if (error) throw error;
      setBusinessScheduleBlocks(items => items.filter(item => !ids.includes(item.id)));
    } catch (error) {
      Alert.alert('Agenda', error.message || 'Não foi possível liberar o dia.');
    }
  }

  const businessMoneyNumber = value => {
    const normalized = String(value || '').replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
    const number = Number(normalized);
    return Number.isFinite(number) ? number : 0;
  };

  async function openBusinessManagement(business) {
    if (!business?.id) return;
    setSelectedBusiness(business);
    setPage('businessDashboard');
    setBusinessManagerLoading(true);
    try {
      const results = await Promise.all([
        supabase.from('stores').select('*').eq('id', business.id).single(),
        supabase.from('business_staff').select('*').eq('store_id', business.id).order('full_name'),
        supabase.from('business_services').select('*').eq('store_id', business.id).order('name'),
        supabase.from('business_working_hours').select('*').eq('store_id', business.id).is('staff_id', null).order('weekday'),
        supabase.from('business_schedule_exceptions').select('*').eq('store_id', business.id).is('staff_id', null).order('exception_date'),
        supabase.from('business_inventory').select('*').eq('store_id', business.id).order('name'),
        supabase.from('business_appointments').select('*').eq('store_id', business.id).in('status', ['pending','confirmed']).gte('starts_at', new Date().toISOString()).order('starts_at').limit(100),
        supabase.from('business_schedule_blocks').select('*').eq('store_id', business.id).gte('ends_at', new Date().toISOString()).order('starts_at').limit(200)
      ]);
      results.forEach(result => { if (result.error) throw result.error; });
      let store = results[0].data;
      if (!store.public_slug) {
        const slug = store.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + String(store.id).slice(0, 6);
        const { data: updatedStore, error: slugError } = await supabase.from('stores').update({ public_slug: slug }).eq('id', store.id).select('*').single();
        if (slugError) throw slugError;
        store = updatedStore;
      }
      setSelectedBusiness(store);
      setBusinessAddressForm({
        street_address: store.street_address || '', address_number: store.address_number || '',
        neighborhood: store.neighborhood || '', postal_code: store.postal_code || '',
        city: store.city || '', state: store.state || '', contact_phone: store.contact_phone || '',
        description: store.description || ''
      });
      setBusinessStaff(results[1].data || []);
      setBusinessServices(results[2].data || []);
      setBusinessHours(results[3].data || []);
      setBusinessExceptions(results[4].data || []);
      setBusinessInventory(results[5].data || []);
      setBusinessAppointments(results[6].data || []);
      setBusinessScheduleBlocks(results[7].data || []);
      if (results[3].data?.length) setBusinessHoursDraft(current => current.map(day => {
        const saved = results[3].data.find(item => Number(item.weekday) === day.weekday);
        return saved ? { ...day, ...saved } : day;
      }));
    } catch (error) {
      Alert.alert('Erro ao abrir gestão', error.message || 'Não foi possível carregar os dados.');
    } finally {
      setBusinessManagerLoading(false);
    }
  }

  function businessBookingUrl(business = selectedBusiness) {
    if (!business?.public_slug) return '';
    const origin = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : 'https://muvora-web.pages.dev';
    return origin + '/agendar/' + business.public_slug;
  }

  async function shareBusinessBookingLink() {
    const url = businessBookingUrl();
    if (!url) return;
    try { await Linking.openURL('https://wa.me/?text=' + encodeURIComponent('Agende seu horário com ' + selectedBusiness.name + ': ' + url)); }
    catch (error) { Alert.alert('Não foi possível compartilhar', error?.message || url); }
  }

  async function pickBusinessLogo() {
    if (!selectedBusiness?.id || !authUser?.id) return;
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) { Alert.alert('Permissão necessária', 'Permita o acesso à galeria para escolher a logomarca.'); return; }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.9, base64: true });
      if (result.canceled || !result.assets?.[0]) return;
      setBusinessLogoBusy(true);
      const asset = result.assets[0];
      const mime = ['image/png','image/webp'].includes(asset.mimeType) ? asset.mimeType : 'image/jpeg';
      const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
      const bytes = asset.base64 ? base64ToUint8Array(asset.base64) : new Uint8Array(await (await fetch(asset.uri)).arrayBuffer());
      if (!bytes.length) throw new Error('Não foi possível ler a imagem.');
      const filePath = authUser.id + '/' + selectedBusiness.id + '/' + Date.now() + '.' + ext;
      const { error: uploadError } = await supabase.storage.from('muvora-business-logos').upload(filePath, bytes, { contentType: mime, cacheControl: '3600', upsert: false });
      if (uploadError) throw uploadError;
      const { data: publicFile } = supabase.storage.from('muvora-business-logos').getPublicUrl(filePath);
      const { data, error } = await supabase.from('stores').update({ logo_url: publicFile.publicUrl }).eq('id', selectedBusiness.id).select('*').single();
      if (error) throw error;
      setSelectedBusiness(data);
      Alert.alert('Logomarca atualizada', 'A identidade visual do seu negócio foi salva.');
    } catch (error) { Alert.alert('Erro ao enviar logomarca', error?.message || 'Tente novamente.'); }
    finally { setBusinessLogoBusy(false); }
  }

  async function toggleBusinessOnlineBooking() {
    if (selectedBusiness?.status !== 'active') {
      Alert.alert('Espaço ainda não liberado', 'O agendamento online será ativado quando o cadastro da empresa estiver ativo.');
      return;
    }
    try {
      setBusinessSaving(true);
      const { data, error } = await supabase.from('stores').update({ booking_enabled: !selectedBusiness.booking_enabled }).eq('id', selectedBusiness.id).select('*').single();
      if (error) throw error;
      setSelectedBusiness(data);
      Alert.alert(data.booking_enabled ? 'Agendamento online ativado' : 'Agendamento online pausado', data.booking_enabled ? 'Os clientes já podem reservar pelo link.' : 'O link ficará pausado para novas reservas.');
    } catch (error) { Alert.alert('Não foi possível atualizar', error?.message || 'Tente novamente.'); }
    finally { setBusinessSaving(false); }
  }

  async function saveBusinessAddress() {
    try {
      setBusinessSaving(true);
      const { data, error } = await supabase.from('stores').update({
        street_address: businessAddressForm.street_address || null,
        address_number: businessAddressForm.address_number || null,
        neighborhood: businessAddressForm.neighborhood || null,
        postal_code: businessAddressForm.postal_code || null,
        city: businessAddressForm.city || null,
        state: businessAddressForm.state || null,
        contact_phone: businessAddressForm.contact_phone || null,
        description: businessAddressForm.description || null
      }).eq('id', selectedBusiness.id).select('*').single();
      if (error) throw error;
      setSelectedBusiness(data);
      Alert.alert('Endereço salvo', 'Os dados do estabelecimento foram atualizados.');
    } catch (error) { Alert.alert('Não foi possível salvar', error.message || 'Verifique os dados.'); }
    finally { setBusinessSaving(false); }
  }

  async function saveBusinessStaff() {
    if (!businessStaffForm.full_name.trim()) { Alert.alert('Informe o nome', 'Digite o nome do profissional.'); return; }
    try {
      setBusinessSaving(true);
      const { data, error } = await supabase.from('business_staff').insert({
        store_id: selectedBusiness.id, full_name: businessStaffForm.full_name.trim(),
        role_title: businessStaffForm.role_title.trim() || null
      }).select('*').single();
      if (error) throw error;
      setBusinessStaff(current => [...current, data].sort((a,b) => a.full_name.localeCompare(b.full_name)));
      setBusinessStaffForm({ full_name: '', role_title: '' });
    } catch (error) { Alert.alert('Erro ao cadastrar profissional', error.message || 'Tente novamente.'); }
    finally { setBusinessSaving(false); }
  }

  async function deleteBusinessRow(table, id, setter) {
    if (!selectedBusiness?.id || !id) {
      const message = 'Não foi possível identificar o registro ou o negócio.';
      if (Platform.OS === 'web') globalThis.alert?.(message);
      else Alert.alert('Erro', message);
      return;
    }

    const performDelete = async () => {
      try {
        const { data, error } = await supabase
          .from(table)
          .delete()
          .eq('id', id)
          .eq('store_id', selectedBusiness.id)
          .select('id');

        if (error) throw error;
        if (!data || data.length === 0) {
          throw new Error('O banco não confirmou a exclusão. Atualize a página e tente novamente.');
        }

        setter(current => current.filter(item => String(item.id) !== String(id)));
      } catch (error) {
        const message = error?.message || 'Não foi possível remover este registro.';
        if (Platform.OS === 'web') globalThis.alert?.('Erro ao excluir: ' + message);
        else Alert.alert('Erro ao excluir', message);
      }
    };

    // Alert.alert não abre de forma confiável na versão web.
    if (Platform.OS === 'web') {
      if (typeof globalThis.confirm === 'function' &&
          !globalThis.confirm('Deseja realmente remover este registro?')) return;
      await performDelete();
      return;
    }

    Alert.alert('Confirmar exclusão', 'Deseja realmente remover este registro?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: performDelete }
    ]);
  }

  async function saveBusinessService() {
    if (!businessServiceForm.name.trim()) { Alert.alert('Informe o serviço', 'Digite o nome do serviço.'); return; }
    try {
      setBusinessSaving(true);
      const { data, error } = await supabase.from('business_services').insert({
        store_id: selectedBusiness.id, name: businessServiceForm.name.trim(),
        description: businessServiceForm.description.trim() || null,
        price: businessMoneyNumber(businessServiceForm.price),
        duration_minutes: Math.max(1, parseInt(businessServiceForm.duration_minutes, 10) || 30)
      }).select('*').single();
      if (error) throw error;
      setBusinessServices(current => [...current, data].sort((a,b) => a.name.localeCompare(b.name)));
      setBusinessServiceForm({ name: '', description: '', price: '', duration_minutes: '45' });
    } catch (error) { Alert.alert('Erro ao cadastrar serviço', error.message || 'Tente novamente.'); }
    finally { setBusinessSaving(false); }
  }

  function normalizeBusinessTime(value) {
    const raw = String(value ?? '').trim();
    if (!raw) return null;
    const shortHour = raw.match(/^(\d{1,2})$/);
    if (shortHour) return String(Number(shortHour[1])).padStart(2, '0') + ':00';
    const compact = raw.match(/^(\d{1,2})(\d{2})$/);
    if (compact) return String(Number(compact[1])).padStart(2, '0') + ':' + compact[2];
    const full = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/);
    if (full) return String(Number(full[1])).padStart(2, '0') + ':' + full[2];
    return raw;
  }

  function updateBusinessHour(weekday, field, value) {
    setBusinessHoursDraft(current => current.map(day => day.weekday === weekday ? { ...day, [field]: value } : day));
  }

  async function saveBusinessHours() {
    setBusinessHoursFeedback('');
    if (!selectedBusiness?.id) {
      setBusinessHoursFeedback('Não foi possível identificar o estabelecimento. Feche e abra novamente a área do negócio.');
      return;
    }
    const normalizedDays = businessHoursDraft.map(day => ({
      ...day,
      opens_at: day.is_day_off ? null : normalizeBusinessTime(day.opens_at),
      closes_at: day.is_day_off ? null : normalizeBusinessTime(day.closes_at),
      break_starts_at: day.is_day_off ? null : normalizeBusinessTime(day.break_starts_at),
      break_ends_at: day.is_day_off ? null : normalizeBusinessTime(day.break_ends_at)
    }));
    const invalid = normalizedDays.find(day => !day.is_day_off && (
      !day.opens_at || !day.closes_at ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(day.opens_at) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(day.closes_at) ||
      day.opens_at >= day.closes_at ||
      (day.break_starts_at && !/^([01]\d|2[0-3]):[0-5]\d$/.test(day.break_starts_at)) ||
      (day.break_ends_at && !/^([01]\d|2[0-3]):[0-5]\d$/.test(day.break_ends_at))
    ));
    if (invalid) {
      setBusinessHoursFeedback('Confira os horários de ' + invalid.label + ': use HH:MM (ex.: 20:00) e deixe o fechamento depois da abertura.');
      return;
    }
    try {
      setBusinessSaving(true);
      const { error: deleteError } = await supabase.from('business_working_hours').delete()
        .eq('store_id', selectedBusiness.id).is('staff_id', null);
      if (deleteError) throw deleteError;
      const rows = normalizedDays.map(day => ({
        store_id: selectedBusiness.id, staff_id: null, weekday: day.weekday,
        is_day_off: !!day.is_day_off,
        opens_at: day.opens_at,
        closes_at: day.closes_at,
        break_starts_at: day.break_starts_at,
        break_ends_at: day.break_ends_at
      }));
      const { data, error } = await supabase.from('business_working_hours').insert(rows).select('*');
      if (error) throw error;
      if (!data || data.length !== 7) throw new Error('O banco não confirmou os 7 dias da semana. Tente novamente.');
      setBusinessHours(data);
      setBusinessHoursDraft(normalizedDays);
      setBusinessHoursFeedback('✓ Horários da semana salvos com sucesso!');
    } catch (error) {
      setBusinessHoursFeedback('Não foi possível salvar: ' + (error?.message || 'Erro inesperado. Tente novamente.'));
    } finally {
      setBusinessSaving(false);
    }
  }

  function businessDateToISO(value) {
    const match = String(value || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!match) return '';
    const day = Number(match[1]), month = Number(match[2]), year = Number(match[3]);
    const date = new Date(year, month - 1, day);
    if (year < 1900 || date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return '';
    return String(year).padStart(4, '0') + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
  }

  function formatBusinessDateBR(value) {
    const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return match ? match[3] + '/' + match[2] + '/' + match[1] : String(value || '');
  }

  async function saveBusinessException() {
    const exceptionDateISO = businessDateToISO(businessExceptionForm.exception_date);
    if (!exceptionDateISO) {
      Alert.alert('Data inválida', 'Informe uma data válida no formato DD/MM/AAAA.'); return;
    }
    try {
      setBusinessSaving(true);
      const { data, error } = await supabase.from('business_schedule_exceptions').insert({
        store_id: selectedBusiness.id, exception_date: exceptionDateISO,
        title: businessExceptionForm.title.trim() || 'Feriado / horário especial',
        is_closed: !!businessExceptionForm.is_closed,
        opens_at: businessExceptionForm.is_closed ? null : businessExceptionForm.opens_at,
        closes_at: businessExceptionForm.is_closed ? null : businessExceptionForm.closes_at
      }).select('*').single();
      if (error) throw error;
      setBusinessExceptions(current => [...current, data].sort((a,b) => a.exception_date.localeCompare(b.exception_date)));
      setBusinessExceptionForm({ exception_date: '', title: '', is_closed: true, opens_at: '09:00', closes_at: '18:00' });
    } catch (error) { Alert.alert('Erro ao cadastrar data especial', error.message || 'Confira a data.'); }
    finally { setBusinessSaving(false); }
  }

  async function cancelBusinessAppointment(appointment) {
    Alert.alert('Cancelar agendamento?', 'O horário será liberado novamente para outros clientes.', [
      { text: 'Manter', style: 'cancel' },
      { text: 'Cancelar reserva', style: 'destructive', onPress: async () => {
        const { error } = await supabase.from('business_appointments').update({ status: 'cancelled' }).eq('id', appointment.id).eq('store_id', selectedBusiness.id);
        if (error) Alert.alert('Não foi possível cancelar', error.message);
        else setBusinessAppointments(current => current.filter(item => item.id !== appointment.id));
      }}
    ]);
  }

  async function saveBusinessInventory() {
    if (!businessInventoryForm.name.trim()) { Alert.alert('Informe o produto', 'Digite o nome do produto.'); return; }
    try {
      setBusinessSaving(true);
      const { data, error } = await supabase.from('business_inventory').insert({
        store_id: selectedBusiness.id, name: businessInventoryForm.name.trim(),
        description: businessInventoryForm.description.trim() || null,
        quantity: Math.max(0, Number(businessInventoryForm.quantity) || 0),
        unit: businessInventoryForm.unit.trim() || 'unidade',
        sale_price: businessMoneyNumber(businessInventoryForm.sale_price),
        low_stock_threshold: Math.max(0, Number(businessInventoryForm.low_stock_threshold) || 0)
      }).select('*').single();
      if (error) throw error;
      setBusinessInventory(current => [...current, data].sort((a,b) => a.name.localeCompare(b.name)));
      setBusinessInventoryForm({ name: '', description: '', quantity: '0', unit: 'unidade', sale_price: '', low_stock_threshold: '0' });
    } catch (error) { Alert.alert('Erro ao cadastrar produto', error.message || 'Tente novamente.'); }
    finally { setBusinessSaving(false); }
  }

  function businessInput(label, value, onChangeText, placeholder, options = {}) {
    return <View style={{ marginBottom: 8 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput value={String(value ?? '')} onChangeText={onChangeText}
        placeholder={placeholder || label} placeholderTextColor="#82909B"
        keyboardType={options.keyboardType || 'default'} multiline={!!options.multiline}
        style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.border, color: C.white, padding: 13, borderRadius: 11, minHeight: options.multiline ? 76 : 47, textAlignVertical: options.multiline ? 'top' : 'center' }} />
    </View>;
  }

  function businessSectionTitle(title, subtitle) {
    return <View style={{ marginTop: 18, marginBottom: 8 }}><Text style={styles.sectionTitle}>{title}</Text>{!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}</View>;
  }

  function renderBusinessDashboard() {
    const field = (key, value) => setBusinessAddressForm(current => ({ ...current, [key]: value }));
    if (businessManagerLoading) return <>{header('Gestão do negócio', 'Carregando...')}<Text style={styles.empty}>Carregando configurações...</Text></>;
    return <>
      {header(selectedBusiness?.name || 'Gestão do negócio', 'Configure seu espaço comercial')}
      <View style={styles.banner}><Text style={styles.bannerEyebrow}>PAINEL DO NEGÓCIO</Text><Text style={styles.bannerTitle}>{selectedBusiness?.name}</Text><Text style={styles.bannerText}>{selectedBusiness?.business_type || 'Empresa'} · {selectedBusiness?.city || ''}/{selectedBusiness?.state || ''} · Cadastro {selectedBusiness?.status || 'pendente'}</Text></View>

      {businessSectionTitle('🏷️ Identidade visual', 'Adicione a logomarca que aparecerá na página de agendamento.')}
      <View style={{ alignItems: 'center', marginBottom: 12 }}>
        {selectedBusiness?.logo_url ? <Image source={{ uri: selectedBusiness.logo_url }} style={{ width: 104, height: 104, borderRadius: 52, backgroundColor: C.card }} /> : <View style={{ width: 104, height: 104, borderRadius: 52, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 38 }}>🏢</Text></View>}
        <Pressable disabled={businessLogoBusy} style={styles.primaryButton} onPress={pickBusinessLogo}><Text style={styles.primaryButtonText}>{businessLogoBusy ? 'Enviando logomarca...' : selectedBusiness?.logo_url ? 'Alterar logomarca' : 'Adicionar logomarca'}</Text></Pressable>
      </View>
      {businessSectionTitle('🔗 Link de agendamento online', 'Compartilhe este endereço no WhatsApp, Instagram ou onde preferir.')}
      <View style={styles.groupCard}><Text selectable style={{ color: C.green, flex: 1, fontSize: 13 }}>{businessBookingUrl() || 'Gerando link...'}</Text></View>
      <Pressable style={styles.primaryButton} onPress={shareBusinessBookingLink}><Text style={styles.primaryButtonText}>Compartilhar link pelo WhatsApp</Text></Pressable>
      <View style={styles.notice}><Text style={styles.noticeText}>{selectedBusiness?.status === 'active' ? (selectedBusiness?.booking_enabled ? 'Agendamento online está ativo.' : 'O link está criado. Ative o recebimento de agendamentos quando estiver pronto.') : 'O link já está criado, mas só aceitará reservas quando o cadastro do negócio estiver ativo.'}</Text></View>
      {selectedBusiness?.status === 'active' && <Pressable disabled={businessSaving} style={styles.secondaryButton} onPress={toggleBusinessOnlineBooking}><Text style={styles.secondaryButtonText}>{selectedBusiness?.booking_enabled ? 'Pausar agendamentos online' : 'Ativar agendamentos online'}</Text></Pressable>}

      {businessSectionTitle('📍 Endereço e contato', 'Complete os dados para seus clientes encontrarem o estabelecimento.')}
      {businessInput('Rua / Avenida',businessAddressForm.street_address,v=>field('street_address',v),'Ex.: Avenida Brasil')}
      {businessInput('Número / complemento',businessAddressForm.address_number,v=>field('address_number',v),'Ex.: 123, sala 2')}
      {businessInput('Bairro',businessAddressForm.neighborhood,v=>field('neighborhood',v),'Seu bairro')}
      {businessInput('CEP',businessAddressForm.postal_code,v=>field('postal_code',v),'00000-000',{keyboardType:'numeric'})}
      {businessInput('Cidade',businessAddressForm.city,v=>field('city',v),'Sua cidade')}
      {businessInput('Estado (UF)',businessAddressForm.state,v=>field('state',v),'RO')}
      {businessInput('WhatsApp',businessAddressForm.contact_phone,v=>field('contact_phone',v),'(00) 00000-0000',{keyboardType:'phone-pad'})}
      {businessInput('Descrição',businessAddressForm.description,v=>field('description',v),'Apresente seu negócio',{multiline:true})}
      <Pressable disabled={businessSaving} style={styles.primaryButton} onPress={saveBusinessAddress}><Text style={styles.primaryButtonText}>{businessSaving?'Salvando...':'Salvar endereço e contato'}</Text></Pressable>

      {businessSectionTitle('👥 Equipe e profissionais','Cadastre quem realiza os serviços.')}
      {businessInput('Nome do profissional',businessStaffForm.full_name,v=>setBusinessStaffForm(x=>({...x,full_name:v})),'Nome completo')}
      {businessInput('Função / especialidade',businessStaffForm.role_title,v=>setBusinessStaffForm(x=>({...x,role_title:v})),'Ex.: barbeiro, manicure, mecânico')}
      <Pressable disabled={businessSaving} style={styles.primaryButton} onPress={saveBusinessStaff}><Text style={styles.primaryButtonText}>＋ Adicionar profissional</Text></Pressable>
      {businessStaff.map(person=><View key={person.id} style={styles.groupCard}><View style={{flex:1}}><Text style={styles.groupName}>{person.full_name}</Text><Text style={styles.groupDescription}>{person.role_title||'Profissional'}</Text></View><Pressable onPress={()=>deleteBusinessRow('business_staff',person.id,setBusinessStaff)}><Text style={{color:'#FF9EAA',fontWeight:'900'}}>Remover</Text></Pressable></View>)}

      {businessSectionTitle('✂️ Serviços e preços','Informe o valor e o tempo médio de cada atendimento.')}
      {businessInput('Nome do serviço',businessServiceForm.name,v=>setBusinessServiceForm(x=>({...x,name:v})),'Ex.: corte masculino')}
      {businessInput('Descrição',businessServiceForm.description,v=>setBusinessServiceForm(x=>({...x,description:v})),'Detalhes do serviço')}
      {businessInput('Preço (R$)',businessServiceForm.price,v=>setBusinessServiceForm(x=>({...x,price:v})),'Ex.: 45,00',{keyboardType:'decimal-pad'})}
      {businessInput('Duração em minutos',businessServiceForm.duration_minutes,v=>setBusinessServiceForm(x=>({...x,duration_minutes:v})),'30',{keyboardType:'numeric'})}
      <Pressable disabled={businessSaving} style={styles.primaryButton} onPress={saveBusinessService}><Text style={styles.primaryButtonText}>＋ Adicionar serviço</Text></Pressable>
      {businessServices.map(service=><View key={service.id} style={styles.groupCard}><View style={{flex:1}}><Text style={styles.groupName}>{service.name}</Text><Text style={styles.groupDescription}>R$ {Number(service.price).toFixed(2).replace('.',',')} · {service.duration_minutes} min</Text></View><Pressable onPress={()=>deleteBusinessRow('business_services',service.id,setBusinessServices)}><Text style={{color:'#FF9EAA',fontWeight:'900'}}>Remover</Text></Pressable></View>)}

      {businessSectionTitle('🕒 Horários de funcionamento','Configure a agenda semanal do estabelecimento.')}
      {businessHoursDraft.map(day=><View key={day.weekday} style={[styles.groupCard,{alignItems:'stretch',flexDirection:'column'}]}>
        <Pressable onPress={()=>updateBusinessHour(day.weekday,'is_day_off',!day.is_day_off)} style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Text style={styles.groupName}>{day.label}</Text><Text style={{color:day.is_day_off?'#FF9EAA':C.green,fontWeight:'800'}}>{day.is_day_off?'Fechado — tocar para abrir':'Aberto — tocar para fechar'}</Text></Pressable>
        {!day.is_day_off&&<View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}>{businessInput('Abre',day.opens_at,v=>updateBusinessHour(day.weekday,'opens_at',v),'09:00')}</View><View style={{flex:1}}>{businessInput('Fecha',day.closes_at,v=>updateBusinessHour(day.weekday,'closes_at',v),'18:00')}</View></View>}
        {!day.is_day_off&&<View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}>{businessInput('Início intervalo',day.break_starts_at,v=>updateBusinessHour(day.weekday,'break_starts_at',v),'12:00')}</View><View style={{flex:1}}>{businessInput('Fim intervalo',day.break_ends_at,v=>updateBusinessHour(day.weekday,'break_ends_at',v),'13:00')}</View></View>}
      </View>)}
      <Pressable disabled={businessSaving} style={[styles.primaryButton,{opacity:businessSaving?0.65:1}]} onPress={saveBusinessHours}><Text style={styles.primaryButtonText}>{businessSaving?'Salvando horários...':'Salvar horários da semana'}</Text></Pressable>
      {!!businessHoursFeedback && <Text accessibilityRole="alert" style={{color:businessHoursFeedback.startsWith('✓')?C.green:'#FF9EAA',fontWeight:'800',marginTop:10,marginBottom:8}}>{businessHoursFeedback}</Text>}


      {businessSectionTitle('📆 Agenda do dia', 'Horários ocupados pelos clientes ou bloqueados manualmente pelo estabelecimento.')}
      <View style={[styles.groupCard,{flexDirection:'column',alignItems:'stretch'}]}>
        <Text style={{color:C.white,fontSize:16,fontWeight:'900',marginBottom:8}}>Escolha o dia</Text>
        <TextInput value={businessAgendaDateInput} onChangeText={value=>{
          const digits=String(value||'').replace(/\D/g,'').slice(0,8);
          const shown=digits.length>4?digits.slice(0,2)+'/'+digits.slice(2,4)+'/'+digits.slice(4):digits.length>2?digits.slice(0,2)+'/'+digits.slice(2):digits;
          setBusinessAgendaDateInput(shown);
          if(digits.length===8){
            const d=Number(digits.slice(0,2)),m=Number(digits.slice(2,4)),y=Number(digits.slice(4,8));
            const check=new Date(y,m-1,d);
            if(y>=2020&&check.getFullYear()===y&&check.getMonth()===m-1&&check.getDate()===d){
              setBusinessAgendaDate(String(y).padStart(4,'0')+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0'));
            }
          }
        }} keyboardType="numeric" maxLength={10} placeholder="DD/MM/AAAA" placeholderTextColor="#82909B" style={{borderWidth:1,borderColor:C.border,borderRadius:12,padding:12,color:C.white,marginBottom:12}} />
        <Text style={{color:C.muted,marginBottom:12}}>Toque em um horário livre para bloquear ou em um bloqueio para liberar. Reservas de clientes não podem ser liberadas por aqui.</Text>
        {businessAgendaException() ? <View style={{backgroundColor:'#40242B',borderWidth:1,borderColor:'#A83A49',borderRadius:14,padding:18,alignItems:'center',marginBottom:8}}>
          <Text style={{color:'#FF9EAA',fontSize:12,fontWeight:'900',letterSpacing:1}}>ESTABELECIMENTO FECHADO</Text>
          <Text style={{color:C.white,fontSize:20,fontWeight:'900',textAlign:'center',marginTop:7}}>{businessAgendaException().title || 'FECHADO'}</Text>
          <Text style={{color:'#E8B8BE',fontSize:12,marginTop:5}}>Não há horários de atendimento nesta data.</Text>
        </View> : businessAgendaSlots().length ? <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
          {businessAgendaSlots().map(slot=>{
            const occupied=!!slot.appointment||!!slot.block;
            const label=slot.appointment?.customer_name || (slot.block?'OCUPADO':'LIVRE');
            return <Pressable key={slot.key} onPress={()=>toggleBusinessAgendaBlock(slot)} style={{width:'23%',minWidth:66,minHeight:76,borderWidth:1.5,borderColor:occupied?'#E32636':'#B9A52D',backgroundColor:occupied?'#350910':'#15191B',borderRadius:14,alignItems:'center',justifyContent:'center',padding:5}}>
              <Text style={{color:occupied?'#FF3447':'#F1D43B',fontWeight:'900',fontSize:15,textDecorationLine:occupied?'line-through':'none'}}>{slot.label}</Text>
              <Text numberOfLines={1} style={{color:occupied?'#FF6470':'#A6E85B',fontWeight:'800',fontSize:10,marginTop:3}}>{label}</Text>
            </Pressable>;
          })}
        </View> : <Text style={{color:C.muted}}>Não há expediente configurado para este dia. Confira os horários de funcionamento.</Text>}
        {!businessAgendaException() && <>
          <View style={{flexDirection:'row',gap:8,marginTop:14}}>
            <Pressable onPress={closeBusinessAgendaDay} style={{flex:1,borderWidth:1,borderColor:'#E32636',borderRadius:12,padding:12,alignItems:'center'}}><Text style={{color:'#FF3447',fontWeight:'900',textAlign:'center'}}>Fechar dia todo</Text></Pressable>
            <Pressable onPress={releaseBusinessAgendaDay} style={{flex:1,borderWidth:1,borderColor:'#B9A52D',borderRadius:12,padding:12,alignItems:'center'}}><Text style={{color:'#F1D43B',fontWeight:'900',textAlign:'center'}}>Liberar dia todo</Text></Pressable>
          </View>
          <Text style={{color:C.white,fontSize:15,marginTop:14}}>Livres: <Text style={{color:C.green,fontWeight:'900'}}>{businessAgendaSlots().filter(slot=>!slot.appointment&&!slot.block).length}</Text> · Ocupados: <Text style={{color:'#FF3447',fontWeight:'900'}}>{businessAgendaSlots().filter(slot=>slot.appointment||slot.block).length}</Text></Text>
        </>}
      </View>

      {businessSectionTitle('📆 Agendamentos recebidos', 'Reservas feitas pelos clientes diretamente pelo seu link.')}
      {businessAppointments.length ? businessAppointments.map(item => {
        const service = businessServices.find(value => value.id === item.service_id);
        const when = new Date(item.starts_at).toLocaleString('pt-BR', { timeZone: selectedBusiness?.timezone || 'America/Porto_Velho', dateStyle: 'short', timeStyle: 'short' });
        return <View key={item.id} style={styles.groupCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.groupName}>{item.customer_name || 'Cliente'} · {service?.name || 'Serviço'}</Text>
            <Text style={styles.groupDescription}>{when} · {item.customer_phone || 'Sem WhatsApp'}</Text>
          </View>
          <Pressable onPress={() => cancelBusinessAppointment(item)}><Text style={{ color: '#FF9EAA', fontWeight: '900' }}>Cancelar</Text></Pressable>
        </View>;
      }) : <View style={styles.emptyCategory}><Text style={styles.emptyCategoryText}>Nenhum agendamento futuro recebido pelo link.</Text></View>}

      {businessSectionTitle('📅 Feriados, folgas e datas especiais','Informe a data no padrão brasileiro: DD/MM/AAAA.')}
      {businessInput('Data',businessExceptionForm.exception_date,v=>{
        const digits=String(v||'').replace(/\D/g,'').slice(0,8);
        const shown=digits.length>4?digits.slice(0,2)+'/'+digits.slice(2,4)+'/'+digits.slice(4):digits.length>2?digits.slice(0,2)+'/'+digits.slice(2):digits;
        setBusinessExceptionForm(x=>({...x,exception_date:shown}));
      },'DD/MM/AAAA',{keyboardType:'numeric'})}
      {businessInput('Descrição',businessExceptionForm.title,v=>setBusinessExceptionForm(x=>({...x,title:v})),'Ex.: Ano Novo, férias, manutenção')}
      <Pressable onPress={()=>setBusinessExceptionForm(x=>({...x,is_closed:!x.is_closed}))} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>{businessExceptionForm.is_closed?'Fechado neste dia (toque para horário especial)':'Horário especial (toque para fechar)'}</Text></Pressable>
      {!businessExceptionForm.is_closed&&<View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}>{businessInput('Abre',businessExceptionForm.opens_at,v=>setBusinessExceptionForm(x=>({...x,opens_at:v})),'09:00')}</View><View style={{flex:1}}>{businessInput('Fecha',businessExceptionForm.closes_at,v=>setBusinessExceptionForm(x=>({...x,closes_at:v})),'18:00')}</View></View>}
      <Pressable disabled={businessSaving} style={styles.primaryButton} onPress={saveBusinessException}><Text style={styles.primaryButtonText}>＋ Adicionar data especial</Text></Pressable>
      {businessExceptions.map(item=><View key={item.id} style={styles.groupCard}><View style={{flex:1}}><Text style={styles.groupName}>{item.title||'Data especial'}</Text><Text style={styles.groupDescription}>{formatBusinessDateBR(item.exception_date)} · {item.is_closed?'Fechado':String(item.opens_at).slice(0,5)+' às '+String(item.closes_at).slice(0,5)}</Text></View><Pressable onPress={()=>deleteBusinessRow('business_schedule_exceptions',item.id,setBusinessExceptions)}><Text style={{color:'#FF9EAA',fontWeight:'900'}}>Remover</Text></Pressable></View>)}

      {businessSectionTitle('📦 Estoque e produtos','Acompanhe quantidades disponíveis e preços de venda.')}
      {businessInput('Nome do produto',businessInventoryForm.name,v=>setBusinessInventoryForm(x=>({...x,name:v})),'Ex.: pomada modeladora')}
      {businessInput('Descrição',businessInventoryForm.description,v=>setBusinessInventoryForm(x=>({...x,description:v})),'Detalhes do produto')}
      <View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}>{businessInput('Quantidade',businessInventoryForm.quantity,v=>setBusinessInventoryForm(x=>({...x,quantity:v})),'0',{keyboardType:'decimal-pad'})}</View><View style={{flex:1}}>{businessInput('Unidade',businessInventoryForm.unit,v=>setBusinessInventoryForm(x=>({...x,unit:v})),'unidade')}</View></View>
      {businessInput('Preço de venda (R$)',businessInventoryForm.sale_price,v=>setBusinessInventoryForm(x=>({...x,sale_price:v})),'Ex.: 29,90',{keyboardType:'decimal-pad'})}
      {businessInput('Avisar quando chegar a',businessInventoryForm.low_stock_threshold,v=>setBusinessInventoryForm(x=>({...x,low_stock_threshold:v})),'Ex.: 3 unidades',{keyboardType:'numeric'})}
      <Pressable disabled={businessSaving} style={styles.primaryButton} onPress={saveBusinessInventory}><Text style={styles.primaryButtonText}>＋ Adicionar produto ao estoque</Text></Pressable>
      {businessInventory.map(item=><View key={item.id} style={styles.groupCard}><View style={{flex:1}}><Text style={styles.groupName}>{item.name}</Text><Text style={styles.groupDescription}>{item.quantity} {item.unit} · R$ {Number(item.sale_price||0).toFixed(2).replace('.',',')} {Number(item.quantity)<=Number(item.low_stock_threshold)?'· Estoque baixo':''}</Text></View><Pressable onPress={()=>deleteBusinessRow('business_inventory',item.id,setBusinessInventory)}><Text style={{color:'#FF9EAA',fontWeight:'900'}}>Remover</Text></Pressable></View>)}

      <View style={styles.notice}><Text style={styles.noticeText}>Os cadastros são salvos no banco e vinculados a este negócio. A agenda pública e os agendamentos automáticos serão ativados depois de validar a disponibilidade e a proteção contra reservas duplicadas.</Text></View>
      <Pressable style={styles.secondaryButton} onPress={()=>setPage('businessHub')}><Text style={styles.secondaryButtonText}>Voltar aos meus negócios</Text></Pressable>
    </>;
  }

  function renderBusinessCreated() { return renderBusinessDashboard(); }

  function renderContent() {
    if (publicBookingSlug) return <BusinessBooking slug={publicBookingSlug} />;
    if (page === 'businessHub') return renderBusinessHub();
    if (page === 'businessRegister') return renderBusinessRegistration();
    if (page === 'businessCreated') return renderBusinessCreated();
    if (page === 'businessDashboard') return renderBusinessDashboard();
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
    if (page === 'security') return renderSecurity();
    if (page === 'resetPassword') return renderAccountPasswordReset();
    if (page === 'premiumListings') return renderPremiumListings();
    if (page === 'offers') return renderBusinessOffers();
    if (page === 'offerPublish') return renderPromotionPublish();
    if (page === 'myOffers') return renderMyBusinessOffers();
    if (page === 'offerDetail') return renderBusinessPromotionDetail();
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
  if (authLoading && !publicBookingSlug) {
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

  // A recuperação de senha é uma sessão temporária: mostrar a tela de redefinição
  // mesmo sem authUser, pois essa sessão nunca deve liberar a área autenticada.
  if (page === 'resetPassword' && passwordRecoveryPending.current) {
    return renderAccountPasswordReset();
  }

  // LINK PÚBLICO DE AGENDAMENTO: cliente acessa sem login/cadastro e sem o menu interno.
  if (publicBookingSlug) return <BusinessBooking slug={publicBookingSlug} />;

  // TELA DE ENTRADA RÁPIDA — BIOMETRIA, PADRÃO OU SENHA
  if (authUser && patternLocked && !publicBookingSlug) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center', padding: 24 }}>
        <StatusBar barStyle="light-content" />
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
          <View style={{ alignItems: 'center' }}>
            <Text style={{ color: C.green, fontSize: 36, fontWeight: '900', letterSpacing: 2 }}>MUVORA.</Text>
            <Text style={{ color: C.white, fontSize: 23, fontWeight: '800', marginTop: 24 }}>Bem-vindo de volta!</Text>
            <Text style={{ color: C.muted, textAlign: 'center', marginTop: 8, marginBottom: 18 }}>Escolha como deseja desbloquear seu acesso.</Text>
            {supportsPasskeys() && (
              <Pressable
                onPress={async () => {
                  try {
                    setAuthLoading(true);
                    await supabase.auth.signOut();
                    setAuthUser(null);
                    setPatternLocked(false);
                    await handlePasskeyLogin();
                  } catch (error) {
                    Alert.alert('Biometria indisponível', error?.message || 'Use seu padrão ou entre com sua senha.');
                  } finally {
                    setAuthLoading(false);
                  }
                }}
                disabled={authLoading}
                style={{ width: '100%', backgroundColor: C.green, padding: 16, borderRadius: 13, alignItems: 'center', marginBottom: 10, opacity: authLoading ? 0.6 : 1 }}
              >
                <Text style={{ color: C.bg, fontWeight: '900', fontSize: 15 }}>🔐 ENTRAR COM DIGITAL / ROSTO</Text>
                <Text style={{ color: C.bg, fontSize: 11, marginTop: 4 }}>Confirmação pelo seu aparelho</Text>
              </Pressable>
            )}
            <Text style={{ color: C.white, fontWeight: '800', marginTop: 12 }}>OU DESENHE SEU PADRÃO 3×3</Text>
            <Text style={{ color: C.muted, textAlign: 'center', marginTop: 6 }}>Conecte os pontos para desbloquear neste dispositivo.</Text>
            {renderPatternGrid(verifyUnlockPattern, 'unlock')}
            {!!patternMessage && <Text style={{ color: '#FF9EAA', textAlign: 'center', marginBottom: 12 }}>{patternMessage}</Text>}
            <Pressable onPress={async () => { await supabase.auth.signOut(); setAuthUser(null); setPatternLocked(false); setAuthPassword(''); }} style={{ padding: 14, marginTop: 4 }}>
              <Text style={{ color: C.green, fontWeight: '800' }}>Usar e-mail e senha</Text>
            </Pressable>
          </View>
        </ScrollView>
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
            onPress={handleGoogleLogin}
            disabled={authLoading}
            style={{ backgroundColor: '#FFFFFF', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 14, opacity: authLoading ? 0.55 : 1, borderWidth: 1, borderColor: '#D7DDE2' }}
          >
            <Text style={{ color: '#202124', fontWeight: '800', fontSize: 15 }}>G  Continuar com Google</Text>
          </Pressable>

          <Pressable
            onPress={authMode === 'register' ? handleRegister : handleLogin}
            disabled={authLoading}
            style={{ backgroundColor: C.green, padding: 17, borderRadius: 12, alignItems: 'center', opacity: authLoading ? 0.55 : 1 }}
          >
            <Text style={{ color: '#101820', fontWeight: 'bold', fontSize: 16 }}>
              {authMode === 'register' ? 'CRIAR CONTA' : 'ENTRAR'}
            </Text>
          </Pressable>

          {authMode === 'login' && supportsPasskeys() && (
            <Pressable
              onPress={handlePasskeyLogin}
              style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.green, padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 12 }}
            >
              <Text style={{ color: C.green, fontWeight: 'bold', fontSize: 15 }}>🔐 ENTRAR COM BIOMETRIA</Text>
            </Pressable>
          )}

          {authMode === 'login' && (
            <>
              <Pressable onPress={handlePasswordRecovery} disabled={authLoading} style={{ padding: 16, alignItems: 'center', opacity: authLoading ? 0.6 : 1 }}>
                <Text style={{ color: C.green }}>{authLoading ? 'Enviando...' : 'Esqueci minha senha'}</Text>
              </Pressable>
              {authFeedback && (
                <View style={{
                  backgroundColor: authFeedback.type === 'success' ? '#173D36' : '#492B32',
                  borderWidth: 1,
                  borderColor: authFeedback.type === 'success' ? C.green : '#D66A78',
                  borderRadius: 13,
                  padding: 14,
                  marginBottom: 14
                }}>
                  <Text style={{ color: authFeedback.type === 'success' ? C.green : '#FF9EAA', fontWeight: '900', fontSize: 13, marginBottom: 5 }}>
                    {authFeedback.type === 'success' ? '✓ ' : '⚠ '}{authFeedback.title}
                  </Text>
                  <Text style={{ color: C.white, fontSize: 12, lineHeight: 18 }}>{authFeedback.message}</Text>
                </View>
              )}
            </>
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
    width: '100%', alignSelf: 'stretch',
    backgroundColor: C.card, borderRadius: 18,
    padding: 22, alignItems: 'center', marginBottom: 15
  },
  productDetailBox: {
    alignSelf: 'stretch', width: 'auto',
    backgroundColor: C.card, borderRadius: 18,
    padding: 16, alignItems: 'center', marginBottom: 15,
    overflow: 'hidden'
  },
  detailIcon: { fontSize: 75, marginBottom: 15 },
  productGallery: {
    width: 'auto', alignSelf: 'stretch', marginBottom: 12,
    alignItems: 'stretch', justifyContent: 'center', minWidth: 0
  },
  productSingleImageWrap: {
    width: 'auto', alignSelf: 'stretch', minWidth: 0,
    alignItems: 'stretch', justifyContent: 'center'
  },
  productSingleImage: {
    width: '100%', height: 250, borderRadius: 12,
    backgroundColor: '#101820'
  },
  productGalleryScroll: {
    width: 'auto', alignSelf: 'stretch', height: 198, flexGrow: 0
  },
  productGalleryContent: {
    alignItems: 'stretch', justifyContent: 'center',
    flexGrow: 1, paddingHorizontal: 0
  },
  productDetailImageWrap: {
    width: '100%', minWidth: '100%', height: 198, flexShrink: 0,
    alignItems: 'stretch', justifyContent: 'center'
  },
  productDetailImage: {
    width: '100%', height: 185,
    borderRadius: 12, backgroundColor: '#101820'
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

// OTA: fluxo de recuperação só abre para type=recovery.

// OTA sync trigger: use the approved Web Teste source without functional changes.
