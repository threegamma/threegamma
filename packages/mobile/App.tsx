import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { WebViewContainer } from "./src/components/WebViewContainer";
import { usePushNotifications } from "./src/hooks/usePushNotifications";

SplashScreen.preventAutoHideAsync();

export default function App() {
  const [isReady, setIsReady] = useState(false);
  const { expoPushToken } = usePushNotifications();

  useEffect(() => {
    async function prepare() {
      setIsReady(true);
    }
    prepare();
  }, []);

  if (!isReady) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <WebViewContainer pushToken={expoPushToken} onReady={() => SplashScreen.hideAsync()} />
    </SafeAreaProvider>
  );
}
