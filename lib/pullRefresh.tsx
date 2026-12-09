import { ComponentType, createContext, useCallback, useContext, useState } from "react";
import { Platform, RefreshControl } from "react-native";

/**
 * Pull down to refresh, like other phone apps (2026-12-09).
 *
 * Wrap a screen with `withPullRefresh(Screen)`, then pass
 * `refreshControl={usePullRefresh()}` to its main ScrollView. A pull
 * remounts the screen, so it reloads everything the way it does on open.
 * Web is left alone: the browser has its own reload.
 */
type Pull = { refreshing: boolean; onRefresh: () => void };
const PullContext = createContext<Pull | null>(null);

export function withPullRefresh<P extends object>(Screen: ComponentType<P>) {
  function Refreshable(props: P) {
    const [key, setKey] = useState(0);
    const [refreshing, setRefreshing] = useState(false);
    const onRefresh = useCallback(() => {
      setRefreshing(true);
      setKey((k) => k + 1);
      setTimeout(() => setRefreshing(false), 900);
    }, []);
    return (
      <PullContext.Provider value={{ refreshing, onRefresh }}>
        <Screen key={key} {...props} />
      </PullContext.Provider>
    );
  }
  return Refreshable;
}

export function usePullRefresh(tint = "#8E5CB8") {
  const pull = useContext(PullContext);
  if (!pull || Platform.OS === "web") return undefined;
  return (
    <RefreshControl
      refreshing={pull.refreshing}
      onRefresh={pull.onRefresh}
      tintColor={tint}
      colors={[tint]}
    />
  );
}
