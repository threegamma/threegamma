import Constants from "expo-constants";
import { useCallback, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { WebViewMessageEvent } from "react-native-webview";
import { WebView } from "react-native-webview";
import type { BridgeMessage } from "../types/bridge";
import { createInjectedJavaScript } from "../utils/webViewInjection";

interface WebViewContainerProps {
  pushToken?: string;
  onReady: () => void;
}

const WEB_APP_BASE_URL =
  (Constants.expoConfig?.extra?.webAppUrl as string) || "http://localhost:5173";

const WEB_APP_URL = `${WEB_APP_BASE_URL}/studio/games`;

export function WebViewContainer({ pushToken, onReady }: WebViewContainerProps) {
  const webViewRef = useRef<WebView>(null);
  const insets = useSafeAreaInsets();

  const handleMessage = useCallback((event: WebViewMessageEvent) => {
    try {
      const message = JSON.parse(event.nativeEvent.data) as BridgeMessage;

      switch (message.type) {
        case "HAPTIC_FEEDBACK":
          // TODO: Trigger haptic feedback via expo-haptics
          break;
        case "SHARE":
          // TODO: Open native share sheet
          break;
        case "OPEN_EXTERNAL":
          // TODO: Open URL in browser
          break;
      }
    } catch (error) {
      console.error("WebView message error:", error);
    }
  }, []);

  const handleLoadEnd = useCallback(() => {
    if (pushToken && webViewRef.current) {
      webViewRef.current.injectJavaScript(`
        window.EXPO_PUSH_TOKEN = "${pushToken}";
        window.dispatchEvent(new CustomEvent('expoPushTokenReady', { detail: "${pushToken}" }));
        true;
      `);
    }
    onReady();
  }, [pushToken, onReady]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <WebView
        ref={webViewRef}
        source={{ uri: WEB_APP_URL }}
        style={styles.webview}
        onMessage={handleMessage}
        onLoadEnd={handleLoadEnd}
        injectedJavaScript={createInjectedJavaScript()}
        cacheEnabled={true}
        allowsInlineMediaPlayback={true}
        mediaPlaybackRequiresUserAction={false}
        allowsBackForwardNavigationGestures={true}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        scrollEnabled={true}
        bounces={true}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  webview: {
    flex: 1,
  },
});
