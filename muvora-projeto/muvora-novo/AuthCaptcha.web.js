import React, { useRef, useState } from 'react';
import HCaptcha from '@hcaptcha/react-hcaptcha';

// Web-only implementation: keep the hCaptcha widget in ordinary DOM elements.
// React Native Web wrappers can apply layout/overflow rules that interfere with
// the third-party iframe used by hCaptcha.
export default function AuthCaptcha({ siteKey, onToken }) {
  const captchaRef = useRef(null);
  const [loadState, setLoadState] = useState('loading');

  function handleVerify(token, eKey) {
    if (token) {
      setLoadState('verified');
      onToken?.(token, eKey);
    }
  }

  function handleError(error) {
    setLoadState('error');
    onToken?.(null);
    console.warn('[MUVORA hCaptcha] Falha ao carregar/verificar:', error);
  }

  return React.createElement(
    'div',
    {
      style: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        width: '100%',
        minHeight: 112,
        marginBottom: 18,
        overflow: 'visible',
        position: 'relative',
        zIndex: 20
      }
    },
    React.createElement(
      'div',
      {
        style: {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 304,
          minWidth: 304,
          minHeight: 78,
          overflow: 'visible'
        }
      },
      React.createElement(HCaptcha, {
        ref: captchaRef,
        sitekey: siteKey,
        size: 'normal',
        theme: 'dark',
        languageOverride: 'pt',
        reCaptchaCompat: false,
        onLoad: () => setLoadState('ready'),
        onReady: () => setLoadState('ready'),
        onVerify: handleVerify,
        onExpire: () => {
          setLoadState('ready');
          onToken?.(null);
        },
        onError: handleError
      })
    ),
    React.createElement(
      'div',
      {
        role: 'status',
        'aria-live': 'polite',
        style: {
          color: loadState === 'error' ? '#FF9AA5' : '#9BAAB5',
          fontSize: 11,
          lineHeight: '16px',
          marginTop: 7,
          textAlign: 'center',
          minHeight: 16
        }
      },
      loadState === 'loading'
        ? 'Carregando verificação de segurança...'
        : loadState === 'error'
          ? 'Não foi possível carregar o hCaptcha. Verifique a conexão e tente novamente.'
          : loadState === 'verified'
            ? 'Verificação concluída.'
            : 'Verificação de segurança hCaptcha'
    )
  );
}
