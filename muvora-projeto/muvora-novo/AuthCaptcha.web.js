import React, { useRef } from 'react';
import { View, Text } from 'react-native';
import HCaptcha from '@hcaptcha/react-hcaptcha';

export default function AuthCaptcha({ siteKey, onToken }) {
  const captchaRef = useRef(null);

  return (
    <View style={{ alignItems: 'center', marginBottom: 18, minHeight: 78 }}>
      <HCaptcha
        ref={captchaRef}
        sitekey={siteKey}
        theme="dark"
        languageOverride="pt"
        onVerify={(token) => onToken?.(token)}
        onExpire={() => onToken?.(null)}
        onError={() => onToken?.(null)}
      />
      <Text style={{ color: '#9BAAB5', fontSize: 11, marginTop: 6, textAlign: 'center' }}>
        Verificação de segurança hCaptcha
      </Text>
    </View>
  );
}
