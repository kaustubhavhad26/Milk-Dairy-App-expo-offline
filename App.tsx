// import { NavigationContainer } from "@react-navigation/native";
// import React, { useEffect } from "react";
// import { ActivityIndicator, View } from "react-native";
// import Toast from "react-native-toast-message";

// import AppNavigator from "./src/navigation/AppNavigator";
// import AuthStack from "./src/navigation/AuthStack";

// import { AuthProvider, useAuth } from "./src/context/AuthContext";
// import { NetworkProvider } from "./src/network/NetworkContext";

// import api from "./src/api/api";
// import { startNetworkListener } from "./src/network/NetworkListener";
// import { retryQueue } from "./src/network/offlineQueue";
// import { cleanOldCacheEntries } from "./src/utils/cacheManager";

// function Root() {
//   const { loading, user } = useAuth();

//   if (loading) {
//     return (
//       <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
//         <ActivityIndicator size="large" />
//       </View>
//     );
//   }

//   console.log("app.tsx: userId ", user?.id);

//   return user ? <AppNavigator /> : <AuthStack />;
// }

// export default function App() {
//   useEffect(() => {
//     // Use centralized network listener
//     const unsubscribe = startNetworkListener(() => retryQueue(api.send));

//     // Clean old cache entries on app start
//     cleanOldCacheEntries();
//     return () => unsubscribe();
//   }, []);

//   return (
//     <AuthProvider>
//       <NetworkProvider>
//         <NavigationContainer>
//           <Root />
//           <Toast />
//         </NavigationContainer>
//       </NetworkProvider>
//     </AuthProvider>
//   );
// }
import { NavigationContainer } from "@react-navigation/native";
import React, { useEffect } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import Toast from "react-native-toast-message";

import AppNavigator from "./src/navigation/AppNavigator";
import AuthStack from "./src/navigation/AuthStack";

import { AuthProvider, useAuth } from "./src/context/AuthContext";
import { NetworkProvider } from "./src/network/NetworkContext";

import api from "./src/api/api";
import { startNetworkListener } from "./src/network/NetworkListener";
import { retryQueue } from "./src/network/offlineQueue";
import { cleanOldCacheEntries } from "./src/utils/cacheManager";

import { useBackgroundSync } from "./src/hooks/useBackgroundSync";

// Error Boundary Component
type AppErrorBoundaryProps = {
  children: React.ReactNode;
};

type AppErrorBoundaryState = {
  hasError: boolean;
};

class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("App crashed:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View
          style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
        >
          <Text>Something went wrong. Please restart the app.</Text>
        </View>
      );
    }

    return this.props.children;
  }
}
function Root() {
  const { loading, user } = useAuth();

  // ADD THIS: Use the background sync hook to automatically sync when online
  useBackgroundSync();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  console.log("app.tsx: userId ", user?.id);

  return user ? <AppNavigator /> : <AuthStack />;
}

export default function App() {
  useEffect(() => {
    const errorHandler = (error: any, isFatal: boolean) => {
      console.error("Global error:", error, isFatal);
    };
    // Use centralized network listener
    const unsubscribe = startNetworkListener(() => retryQueue(api.send));

    // Clean old cache entries on app start
    cleanOldCacheEntries();
    return () => unsubscribe();
  }, []);

  return (
    <AppErrorBoundary>
      <AuthProvider>
        <NetworkProvider>
          <NavigationContainer>
            <Root />
            <Toast />
          </NavigationContainer>
        </NetworkProvider>
      </AuthProvider>
    </AppErrorBoundary>
  );
}
