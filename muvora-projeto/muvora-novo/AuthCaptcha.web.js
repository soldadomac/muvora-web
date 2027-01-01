import React, { useEffect, useRef, useState } from 'react';

// hCaptcha requires its documented API onload callback before explicit render.
// A plain script "load" event can happen before the SDK has completed setup.
let hcaptchaLoaderPromise = null;
const READY_CALLBACK = 'muvoraHCaptchaApiReady';

function loadHCaptchaApi() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('O hCaptcha só pode ser iniciado no navegador.'));
  }

  if (window.hcaptcha && typeof window.hcaptcha.render === 'function' && window.__muvoraHCaptchaReady) {
    return Promise.resolve(window.hcaptcha);
  }

  if (!hcaptchaLoaderPromise) {
    hcaptchaLoaderPromise = new Promise((resolve, reject) => {
      let settled = false;
      const finish = (error) => {
        if (settled) return;
        settled = true;
        if (error) {
          hcaptchaLoaderPromise = null;
          reject(error);
        } else if (window.hcaptcha && typeof window.hcaptcha.render === 'function') {
          window.__muvoraHCaptchaReady = true;
          resolve(window.hcaptcha);
        } else {
          hcaptchaLoaderPromise = null;
          reject(new Error('O hCaptcha chamou o carregamento, mas a função de renderização não ficou disponível.'));
        }
      };

      // The callback must exist before api.js is requested.
      window[READY_CALLBACK] = () => finish(null);

      let script = document.querySelector('script[data-muvora-hcaptcha="true"]');
      if (script) {
        // If a previous script is already present but its SDK callback has not
        // fired, wait for the SDK callback rather than relying on load events.
        if (window.hcaptcha && typeof window.hcaptcha.render === 'function') {
          finish(null);
        } else {
          const timeoutId = window.setTimeout(() => {
            finish(new Error('O hCaptcha demorou para inicializar. Verifique bloqueadores de conteúdo ou a conexão.'));
          }, 15000);
          const previous = window[READY_CALLBACK];
          window[READY_CALLBACK] = () => {
            window.clearTimeout(timeoutId);
            previous?.();
          };
        }
        return;
      }

      script = document.createElement('script');
      script.src = 'https://js.hcaptcha.com/1/api.js?onload=' + READY_CALLBACK + '&render=explicit&recaptchacompat=off&hl=pt';
      script.async = true;
      script.defer = true;
      script.dataset.muvoraHcaptcha = 'true';
      script.onerror = () => finish(new Error('O navegador bloqueou ou não conseguiu baixar o script do hCaptcha.'));
      document.head.appendChild(script);

      window.setTimeout(() => {
        finish(new Error('O hCaptcha não respondeu ao carregamento. Confira a conexão, bloqueadores e permissões do domínio.'));
      }, 20000);
    });
  }

  return hcaptchaLoaderPromise;
}

export default function AuthCaptcha({ siteKey, onToken }) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const onTokenRef = useRef(onToken);
  const [loadState, setLoadState] = useState('loading');
  const [diagnostic, setDiagnostic] = useState('');

  useEffect(() => { onTokenRef.current = onToken; }, [onToken]);

  useEffect(() => {
    let cancelled = false;

    async function mountCaptcha() {
      setLoadState('loading');
      setDiagnostic('');
      try {
        const api = await loadHCaptchaApi();
        if (cancelled || !containerRef.current) return;

        containerRef.current.replaceChildren();
        const widgetId = api.render(containerRef.current, {
          sitekey: siteKey,
          size: 'normal',
          theme: 'dark',
          hl: 'pt',
          tabindex: 0,
          callback: (token, eKey) => {
            if (!token) return;
            setLoadState('verified');
            setDiagnostic('');
            onTokenRef.current?.(token, eKey);
          },
          'expired-callback': () => {
            setLoadState('ready');
            onTokenRef.current?.(null);
          },
          'error-callback': (error) => {
            setLoadState('error');
            setDiagnostic(String(error || 'Erro retornado pelo hCaptcha.'));
            onTokenRef.current?.(null);
            console.error('[MUVORA hCaptcha] error-callback:', error);
          }
        });
        widgetIdRef.current = widgetId;

        // Confirm that the SDK actually inserted its iframe. A successful
        // render() return alone does not prove the widget is visible.
        window.setTimeout(() => {
          if (cancelled || !containerRef.current) return;
          const iframe = containerRef.current.querySelector('iframe');
          if (!iframe) {
            setLoadState('error');
            setDiagnostic('A API carregou, mas não inseriu o quadro de verificação. Confira se o domínio está autorizado no painel hCaptcha.');
            console.error('[MUVORA hCaptcha] render() não inseriu iframe.', {
              hostname: window.location.hostname,
              sitekeyPresent: Boolean(siteKey),
              widgetId
            });
          } else {
            setLoadState('ready');
          }
        }, 1200);
      } catch (error) {
        if (cancelled) return;
        setLoadState('error');
        setDiagnostic(error?.message || 'Falha desconhecida ao iniciar o hCaptcha.');
        onTokenRef.current?.(null);
        console.error('[MUVORA hCaptcha] Inicialização falhou:', error);
      }
    }

    mountCaptcha();
    return () => {
      cancelled = true;
      const api = typeof window !== 'undefined' ? window.hcaptcha : null;
      if (api && widgetIdRef.current !== null) {
        try { api.remove(widgetIdRef.current); }
        catch (error) { console.warn('[MUVORA hCaptcha] Falha ao limpar widget:', error); }
      }
      widgetIdRef.current = null;
    };
  }, [siteKey]);

  const statusText = loadState === 'loading'
    ? 'Preparando verificação de segurança...'
    : loadState === 'error'
      ? 'Não foi possível exibir a verificação. ' + diagnostic
      : loadState === 'verified'
        ? 'Verificação concluída.'
        : 'Verificação de segurança hCaptcha';

  return React.createElement(
    'div',
    {
      style: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: '100%',
        minHeight: 112,
        marginBottom: 18,
        overflow: 'visible',
        position: 'relative',
        zIndex: 20
      }
    },
    React.createElement('div', {
      ref: containerRef,
      style: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 304,
        minWidth: 304,
        minHeight: 78,
        overflow: 'visible'
      }
    }),
    React.createElement('div', {
      role: 'status',
      'aria-live': 'polite',
      style: {
        color: loadState === 'error' ? '#FF9AA5' : '#9BAAB5',
        fontSize: 11,
        lineHeight: '16px',
        marginTop: 7,
        textAlign: 'center',
        minHeight: 16,
        maxWidth: 320
      }
    }, statusText)
  );
}
