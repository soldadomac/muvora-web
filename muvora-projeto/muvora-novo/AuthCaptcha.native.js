import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { Hcaptcha } from '@hcaptcha/react-native-hcaptcha';

export default function AuthCaptcha({ siteKey, onToken }) {
  const [verified, setVerified] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  function handleMessage(event) {
    const message = event?.nativeEvent?.data;
    if (!message) return;

    // "open" only means the visual challenge opened; it is not a token.
    if (message === 'open') return;

    if (event?.success && message.length > 35) {
      setVerified(true);
      setErrorMessage('');
      onToken?.(message, event.markUsed);
      return;
    }

    if (message === 'challenge-closed' || message === 'cancel') {
      setVerified(false);
      onToken?.(null);
      return;
    }

    // Ignore normal SDK lifecycle messages; show real loading/script errors.
    if (
      message === 'loading' ||
      message === '__hcaptcha_ready__' ||
      message === 'challenge-expired'
    ) {
      return;
    }

    setVerified(false);
    onToken?.(null);
    setErrorMessage(
      message === 'script-error'
        ? 'Não foi possível carregar o hCaptcha. Verifique a conexão e tente novamente.'
        : 'A verificação não foi carregada corretamente. Tente novamente.'
    );
  }

  return (
    <View style={{ width: '100%', minHeight: 94, marginBottom: 18, alignItems: 'center' }}>
      <Hcaptcha
        siteKey={siteKey}
        url="https://hcaptcha.com"
        size="normal"
        languageCode="pt"
        theme="dark"
        showLoading={true}
        loadingIndicatorColor="#16B8A6"
        sentry={true}
        backgroundColor="transparent"
        onMessage={handleMessage}
        style={{ width: 304, height: 82, backgroundColor: 'transparent' }}
      />
      <Text style={{ color: verified ? '#16B8A6' : '#9BAAB5', fontSize: 11, marginTop: 5, textAlign: 'center' }}>
        {verified ? '✓ Verificação concluída' : 'Verificação de segurança hCaptcha'}
      </Text>
      {!!errorMessage && (
        <Text style={{ color: '#FF9AA5', fontSize: 11, marginTop: 5, textAlign: 'center' }}>
          {errorMessage}
        </Text>
      )}
    </View>
  );
}
