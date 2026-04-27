export function createInjectedJavaScript(): string {
  return `
    (function() {
      window.IS_NATIVE_APP = true;
      window.PLATFORM = 'ios';

      window.nativeBridge = {
        postMessage: function(message) {
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify(message));
          }
        },

        hapticFeedback: function(style) {
          this.postMessage({ type: 'HAPTIC_FEEDBACK', payload: { style: style || 'medium' } });
        },

        share: function(title, message, url) {
          this.postMessage({ type: 'SHARE', payload: { title: title, message: message, url: url } });
        },

        openExternal: function(url) {
          this.postMessage({ type: 'OPEN_EXTERNAL', payload: { url: url } });
        }
      };

      window.addEventListener('DOMContentLoaded', function() {
        window.dispatchEvent(new CustomEvent('nativeBridgeReady'));
      });
    })();
    true;
  `;
}
