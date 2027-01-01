import React, { useEffect, useRef, useState } from 'react';

let hcaptchaLoaderPromise = null;

function loadHCaptchaApi() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('hCaptcha só pode ser carregado no navegador.'));
  }
  if (window.hcaptcha && typeof window.hcaptcha.render === 'function') {
    return Promise.resolve(window.hcaptcha);
  }
  if (!hcaptchaLoaderPromise) {
    hcaptchaLoaderPromise = new Promise((resolve, reject) => {
      let script = document.querySelector('script[data-muvora-hcaptcha="true"]');
      const handleLoad = () => {
        if (window.hcaptcha && typeof window.hcaptcha.render === 'function') resolve(window.hcaptcha);
        else {
          hcaptchaLoaderPromise = null;
          reject(new Error('A API do hCaptcha carregou, mas não ficou disponível.'));
        }
      };
      const handleError = () => {
        hcaptchaLoaderPromise = null;
        reject(new Error('Não foi possível carregar o script do hCaptcha.'));
      };
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://js.hcaptcha.com/1/api.js?render=explicit&recaptchacompat=off&hl=pt';
        script.async = true;
        script.defer = true;
        script.dataset.muvoraHcaptcha = 'true';
        script.addEventListener('load', handleLoad, { once: true });
        script.addEventListener('error', handleError, { once: true });
        document.head.appendChild(script);
      } else {
        script.addEventListener('load', handleLoad, { once: true });
        script.addEventListener('error', handleError, { once: true });
      }
    });
  }
  return hcaptchaLoaderPromise;
}

export default function AuthCaptcha({ siteKey, onToken }) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const onTokenRef = useRef(onToken);
  const [loadState, setLoadState] = useState('loading');

  useEffect(() => { onTokenRef.current = onToken; }, [onToken]);

  useEffect(() => {
    let cancelled = false;
    async function mountCaptcha() {
      try {
        setLoadState('loading');
        const api = await loadHCaptchaApi();
        if (cancelled || !containerRef.current) return;
        containerRef.current.replaceChildren();
        widgetIdRef.current = api.render(containerRef.current, {
          sitekey: siteKey,
          size: 'normal',
          theme: 'dark',
          hl: 'pt',
          tabindex: 0,
          callback: (token, eKey) => {
            if (!token) return;
            setLoadState('verified');
            onTokenRef.current?.(token, eKey);
          },
          'expired-callback': () => {
            setLoadState('ready');
            onTokenRef.current?.(null);
          },
          'error-callback': (error) => {
            setLoadState('error');
            onTokenRef.current?.(null);
            console.warn('[MUVORA hCaptcha] Erro no widget:', error);
          }
        });
        setLoadState('ready');
      } catch (error) {
        if (cancelled) return;
        setLoadState('error');
        onTokenRef.current?.(null);
        console.error('[MUVORA hCaptcha] Não foi possível montar o widget:', error);
      }
    }
    mountCaptcha();
    return () => {
      cancelled = true;
      const api = typeof window !== 'undefined' ? window.hcaptcha : null;
      if (api && widgetIdRef.current !== null) {
        try { api.remove(widgetIdRef.current); }
        catch (error) { console.warn('[MUVORA hCaptcha] Limpeza do widget:', error); }
      }
      widgetIdRef.current = null;
    };
  }, [siteKey]);

  return React.createElement(
    'div',
    { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', width: '100%', minHeight: 112, marginBottom: 18, overflow: 'visible', position: 'relative', zIndex: 20 } },
    React.createElement('div', {
      ref: containerRef,
      style: { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 304, minWidth: 304, minHeight: 78, overflow: 'visible' }
    }),
    React.createElement(
      'div',
      { role: 'status', 'aria-live': 'polite', style: { color: loadState === 'error' ? '#FF9AA5' : '#9BAAB5', fontSize: 11, lineHeight: '16px', marginTop: 7, textAlign: 'center', minHeight: 16 } },
      loadState === 'loading' ? 'Carregando verificação de segurança...'
        : loadState === 'error' ? 'Não foi possível carregar o hCaptcha. Confira a conexão ou as permissões do domínio.'
        : loadState === 'verified' ? 'Verificação concluída.'
        : 'Verificação de segurança hCaptcha'
    )
  );
}
