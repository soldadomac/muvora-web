import React, { useRef, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import ConfirmHcaptcha from '@hcaptcha/react-native-hcaptcha';

export default function AuthCaptcha({ siteKey, onToken }) {
  const captchaRef = useRef(null);
  const [verified, setVerified] = useState(false);

  function handleMessage(event) {
    const message = event?.nativeEvent?.data;
    if (!message) return;

    if (message === 'open') return;
    if (message === 'challenge-closed') {
      captchaRef.current?.hide?.();
      return;
    }

    if (event?.success) {
      event.markUsed?.();
      captchaRef.current?.hide?.();
      setVerified(true);
      onToken?.(message);
    } else if (message !== 'loading' && message !== 'expired') {
      setVerified(false);
      onToken?.(null);
    }
  }

  return (
    <View style={{ marginBottom: 18 }}>
      <Pressable
        onPress={() => captchaRef.current?.show?.()}
        style={{
          backgroundColor: '#1C2A34',
          borderWidth: 1,
          borderColor: verified ? '#16B8A6' : '#40515D',
          borderRadius: 12,
          padding: 15,
          alignItems: 'center'
        }}
      >
        <Text style={{ color: verified ? '#16B8A6' : '#FFFFFF', fontWeight: '700' }}>
          {verified ? '✓ Verificação concluída' : 'Verificar que não sou robô'}
        </Text>
      </Pressable>
      <Text style={{ color: '#9BAAB5', fontSize: 11, marginTop: 7, textAlign: 'center' }}>
        Toque acima para abrir a verificação hCaptcha.
      </Text>
      <ConfirmHcaptcha
        ref={captchaRef}
        siteKey={siteKey}
        baseUrl="https://hcaptcha.com"
        languageCode="pt"
        onMessage={handleMessage}
      />
    </View>
  );
}
