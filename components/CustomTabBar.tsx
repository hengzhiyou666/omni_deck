import { useThemeStyles } from '../hooks/useAppTheme';
import type { AppTheme } from '../constants/theme';
import { Ionicons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useNavigationState } from "@react-navigation/native";
import { useRouter, useSegments } from "expo-router";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLayoutStore } from "../stores/useLayoutStore";
import { useRosStore } from "../stores/useRosStore";
import { useSettingsStore } from "../stores/useSettingsStore";
import { useProductCopy, type ProductCopyKey } from "../lib/product-copy";

export const RAIL_WIDTH = 64;

const TAB_CONFIG: Record<
  string,
  { labelKey: ProductCopyKey; icon: keyof typeof Ionicons.glyphMap }
> = {
  index: { labelKey: "tabs.home", icon: "home-outline" },
  device: { labelKey: "tabs.device", icon: "hardware-chip-outline" },
  control: { labelKey: "tabs.control", icon: "game-controller-outline" },
  mission: { labelKey: "tabs.mission", icon: "clipboard-outline" },
  settings: { labelKey: "tabs.settings", icon: "settings-outline" },
};

const TAB_ROUTES = ["index", "device", "control", "mission", "settings"];

/**
 * Portrait bottom tab bar — rendered via Tabs tabBar prop
 */
export function CustomTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const { theme, styles } = useThemeStyles(createStyles);
  const connectionStatus = useRosStore((s) => s.connection.status);
  const isConnected = connectionStatus === "connected";
  const insets = useSafeAreaInsets();
  const { pc } = useProductCopy();

  if (state.routes[state.index]?.name === 'control') return null;

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <View style={styles.tabBar}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;
          const config = TAB_CONFIG[route.name];

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: "tabLongPress",
              target: route.key,
            });
          };

          const color = isFocused
            ? theme.colors.accentPrimary
            : theme.colors.textMuted;

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? (config ? pc(config.labelKey) : route.name)}
              onPress={onPress}
              onLongPress={onLongPress}
              style={styles.tab}
              activeOpacity={0.7}
            >
              <View style={styles.labelContainer}>
                <View style={[styles.tabIcon, isFocused && styles.tabIconActive, route.name === "control" && styles.controlIcon]}>
                  <Ionicons
                    name={config?.icon ?? 'ellipse-outline'}
                    size={20}
                    color={route.name === "control" ? theme.colors.onAccent : color}
                  />
                  {route.name === "index" && isConnected && <View style={styles.statusDot} />}
                </View>
                <Text style={[styles.label, { color }, isFocused && styles.labelActive]} numberOfLines={1}>
                  {config ? pc(config.labelKey) : route.name}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Landscape side rail — rendered as a sibling to Tabs in _layout.tsx
 */
export function LandscapeTabRail() {
  const { theme, styles } = useThemeStyles(createStyles);
  const connectionStatus = useRosStore((s) => s.connection.status);
  const isConnected = connectionStatus === "connected";
  const insets = useSafeAreaInsets();
  const railSide = useSettingsStore((s) => s.tabRailSide);
  const router = useRouter();
  const segments = useSegments();
  const editMode = useLayoutStore((s) => s.editMode);
  const setEditMode = useLayoutStore((s) => s.setEditMode);
  const { pc } = useProductCopy();

  // Determine active tab from route segments
  // (expo-router 55 types useSegments() as a 1-tuple by default; the hook
  // actually returns the full segment array at runtime)
  const currentSegment = (segments as readonly string[])[1] || "index";
  const activeIndex = TAB_ROUTES.indexOf(currentSegment);
  const isOnControlTab = currentSegment === "control";

  const isLeft = railSide === "left";
  const sideInset = isLeft ? insets.left : insets.right;

  return (
    <View
      style={[
        styles.railContainer,
        isLeft
          ? { borderRightWidth: 1, borderLeftWidth: 0, paddingLeft: sideInset }
          : { borderLeftWidth: 1, borderRightWidth: 0, paddingRight: sideInset },
        { width: RAIL_WIDTH + sideInset, paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      {TAB_ROUTES.map((routeName, index) => {
        const isFocused = index === activeIndex;
        const config = TAB_CONFIG[routeName];
        const iconColor = isFocused
          ? theme.colors.accentPrimary
          : theme.colors.textMuted;

        return (
          <TouchableOpacity
            key={routeName}
            accessibilityRole="button"
            accessibilityState={isFocused ? { selected: true } : {}}
            accessibilityLabel={pc(config.labelKey)}
            onPress={() => {
              if (routeName === "index") router.push("/(tabs)");
              else router.push(`/(tabs)/${routeName}` as any);
            }}
            style={[styles.railTab, isFocused && styles.railTabActive]}
            activeOpacity={0.7}
          >
            <View style={[styles.railIcon, routeName === "control" && styles.controlIcon]}>
              <Ionicons name={config.icon} size={19} color={routeName === "control" ? theme.colors.onAccent : iconColor} />
              {routeName === "index" && isConnected && <View style={styles.statusDot} />}
            </View>
            <Text style={[styles.railLabel, { color: iconColor }, isFocused && styles.labelActive]} numberOfLines={1}>
              {pc(config.labelKey)}
            </Text>
          </TouchableOpacity>
        );
      })}

      {/* Layout controls on control tab */}
      {isOnControlTab && (
        <View style={styles.railControls}>
          <View style={styles.railDivider} />
          <TouchableOpacity
            style={styles.railTab}
            onPress={() => {
              useLayoutStore.setState({ layoutListOpen: true });
            }}
            activeOpacity={0.7}
          >
            <Ionicons
              name="layers-outline"
              size={20}
              color={theme.colors.textMuted}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.railTab, editMode && styles.railEditActive]}
            onPress={() => setEditMode(!editMode)}
            activeOpacity={0.7}
          >
            <Ionicons
              name={editMode ? "checkmark" : "pencil-outline"}
              size={20}
              color={editMode ? theme.colors.onAccent : theme.colors.textMuted}
            />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  // Portrait bottom bar
  container: {
    backgroundColor: theme.colors.bgElevated,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderSubtle,
  },
  tabBar: {
    flexDirection: "row",
    minHeight: theme.sizes.bottomBar,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  tab: {
    flex: 1,
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  labelContainer: {
    flexDirection: "column",
    alignItems: "center",
    gap: 3,
  },
  tabIcon: {
    width: 42,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  tabIconActive: { backgroundColor: theme.colors.accentPrimaryMuted },
  controlIcon: { backgroundColor: theme.colors.accentPrimary },
  statusDot: {
    position: "absolute",
    top: 2,
    right: 5,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: theme.colors.bgElevated,
    backgroundColor: theme.colors.statusConnected,
  },
  label: {
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0,
  },
  labelActive: { fontWeight: '700' },
  // Landscape side rail
  railContainer: {
    backgroundColor: theme.colors.bgElevated,
    borderColor: theme.colors.borderSubtle,
    justifyContent: "center",
    alignItems: "center",
  },
  railTab: {
    width: 54,
    minHeight: 46,
    borderRadius: theme.radius.md,
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
    paddingHorizontal: 2,
    marginVertical: 2,
  },
  railTabActive: {
    backgroundColor: theme.colors.accentPrimaryMuted,
  },
  railIcon: {
    width: 34,
    height: 24,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  railLabel: { fontSize: 9, fontWeight: '600' },
  railControls: {
    alignItems: "center",
    marginTop: 8,
  },
  railDivider: {
    width: 24,
    height: 1,
    backgroundColor: theme.colors.borderSubtle,
    marginBottom: 8,
  },
  railEditActive: {
    backgroundColor: theme.colors.accentPrimary,
  },
});
