import React, { useRef, useState } from 'react';
import { View, Text } from 'react-native';
import HCaptcha from '@hcaptcha/react-hcaptcha';

export default function AuthCaptcha({ siteKey, onToken }) {
  const captchaRef = useRef(null);
  const [loadState, setLoadState] = useState('loading');

  function handleVerify(token) {
    if (token) {
      setLoadState('ready');
      onToken?.(token);
    }
  }

  function handleError(error) {
    setLoadState('error');
    onToken?.(null);
    console.warn('[MUVORA hCaptcha] Falha ao carregar/verificar:', error);
  }

  return (
    <View
      style={{
        width: '100%',
        minHeight: 112,
        alignItems: 'center',
        justifyContent: 'flex-start',
        alignSelf: 'center',
        marginBottom: 18,
        overflow: 'visible',
        zIndex: 10
      }}
    >
      <View
        style={{
          width: 304,
          minHeight: 78,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'visible'
        }}
      >
        <HCaptcha
          ref={captchaRef}
          sitekey={siteKey}
          size="normal"
          theme="dark"
          languageOverride="pt"
          onLoad={() => setLoadState('ready')}
          onVerify={handleVerify}
          onExpire={() => {
            setLoadState('ready');
            onToken?.(null);
          }}
          onError={handleError}
        />
      </View>

      <Text
        style={{
          color: loadState === 'error' ? '#FF9AA5' : '#9BAAB5',
          fontSize: 11,
          marginTop: 7,
          textAlign: 'center'
        }}
      >
        {loadState === 'loading'
          ? 'Carregando verificação de segurança...'
          : loadState === 'error'
            ? 'Não foi possível carregar o hCaptcha. Verifique a conexão e tente novamente.'
            : 'Verificação de segurança hCaptcha'}
      </Text>
    </View>
  );
}
