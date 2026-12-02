import React, { useEffect, useState } from 'react';
import { Alert, Linking, Platform, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import type { AppTheme } from '../constants/theme';
import { useThemeStyles } from '../hooks/useAppTheme';
import { BleTransport } from '../lib/ble-transport';
import { parseConnectionInput, formatConnectionUrl } from '../lib/connection-url';
import { robotBle, requestWifiPermission } from '../modules/expo-robot-ble/src';
import { parseHotspotConnection, waitForRobotControl } from '../lib/robot-hotspot';
import { useRosStore } from '../stores/useRosStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import { usePairingStore } from '../stores/usePairingStore';
import { useWifiStore } from '../stores/useWifiStore';
import { ProductButton, ProductCard, SectionHeader } from './ProductUI';
import { TrafficPanel } from './TrafficPanel';
import { BluetoothConnect } from './BluetoothConnect';

export function NetworkSettings({ onConnected }: { onConnected?: () => void }) {
  const { theme, styles } = useThemeStyles(createStyles);
  const zh = useSettingsStore(s => s.language) === 'zh';
  const transport = useRosStore(s => s.transport);
  const connected = useRosStore(s => s.connection.status) === 'connected';
  const savedConnections = useRosStore(s => s.savedConnections);
  const savedWifi = useWifiStore(s => s.networks);
  const wifiLoaded = useWifiStore(s => s.loaded);
  const wifiError = useWifiStore(s => s.error);
  const [advanced, setAdvanced] = useState(false);
  const [stage, setStage] = useState('');
  const [ready, setReady] = useState(false);
  const [hotspot, setHotspot] = useState<{ ssid: string; password: string; endpoint: string } | null>(null);
  const [mode, setMode] = useState<'hotspot' | 'wifi' | 'remote'>('hotspot');
  const pairing = usePairingStore(s => s.pairing);
  const [remoteEndpoint, setRemoteEndpoint] = useState(() =>
    useRosStore.getState().savedConnections.find(c => c.url.startsWith('wss://'))?.url || '');
  const [remoteUser, setRemoteUser] = useState(pairing?.user || 'operator');
  const [remoteToken, setRemoteToken] = useState(pairing?.token || '');
  const [ssid, setSsid] = useState(() => useWifiStore.getState().selectedSsid || savedWifi[0]?.ssid || '');
  const [password, setPassword] = useState(() => savedWifi.find(n => n.ssid === ssid)?.password || '');
  const [remember, setRemember] = useState(true);
  const [networks, setNetworks] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [endpoint, setEndpoint] = useState('ws://192.168.50.1:8765');
  const [snapshot, setSnapshot] = useState<any>(null);
  const ble = transport instanceof BleTransport && connected;
  const savedBluetooth = savedConnections.filter(c => c.url.startsWith('ble://'));
  useEffect(() => { void useWifiStore.getState().load(); }, []);
  useEffect(() => {
    if (!wifiLoaded || ssid) return;
    const store = useWifiStore.getState();
    const saved = store.networks.find(n => n.ssid === store.selectedSsid) || store.networks[0];
    if (saved) { setSsid(saved.ssid); setPassword(saved.password); }
  }, [wifiLoaded]);
  const selectWifi = (name: string) => {
    setSsid(name);
    setPassword(savedWifi.find(n => n.ssid === name)?.password || '');
    useWifiStore.getState().select(name);
  };
  const forgetWifi = async (name: string) => {
    setPending(true);
    try {
      await useWifiStore.getState().forget(name);
      if (ssid === name) {
        const store = useWifiStore.getState();
        const next = store.networks.find(n => n.ssid === store.selectedSsid);
        setSsid(next?.ssid || ''); setPassword(next?.password || '');
      }
    } catch { /* The store exposes a non-sensitive persistence error below. */ }
    finally { setPending(false); }
  };
  useEffect(() => {
    // Credentials belong to the selected robot, never to the next BLE device.
    if (ble) { setHotspot(null); setReady(false); setNotice(''); }
  }, [transport, ble]);
  useEffect(() => {
    setSnapshot(null);
    if (!connected || !transport) return;
    return transport.subscribe('/omni/network/status', 'std_msgs/msg/String', msg => {
      try {
        const data = JSON.parse(msg.data); setSnapshot(data);
        if (data.ready && data.endpoint && !data.endpoint.startsWith('ws://:')) setEndpoint(current => current === 'ws://192.168.50.1:8765' ? data.endpoint : current);
      } catch {}
    }).unsubscribe;
  }, [transport, connected]);
  const request = async (action: string) => {
    if (!(transport instanceof BleTransport)) return;
    setPending(true); setNotice('');
    try {
      if (action === 'wifi') { setReady(false); await requestWifiPermission(); }
      const result = await transport.requestNetwork({ action, ...(action === 'scan' ? {} : { ssid, password }) });
      if (result.networks) setNetworks(result.networks);
      else {
        if (result.endpoint) setEndpoint(result.endpoint);
        if (result.mode === 'hotspot' && result.password) setHotspot(parseHotspotConnection(result));
        if (result.mode === 'wifi') {
          setHotspot(null);
          // Robot activation succeeded. Keep credentials even if the phone
          // declines its Wi-Fi prompt or the data service is not ready yet.
          try {
            const store = useWifiStore.getState();
            if (remember) await store.save(ssid, password);
            else await store.forget(ssid);
          } catch { /* Continue joining; persistence errors stay visible. */ }
          setNotice(zh ? `狗子已关闭热点并连接 ${ssid}。正在连接同一 Wi-Fi…` : `Hotspot closed. Robot joined ${ssid}. Joining the same Wi-Fi…`);
          await robotBle!.joinWifi(ssid, password, new URL(result.endpoint).hostname);
          await connectData(result.endpoint);
        } else setNotice(zh ? '热点已配置，可点击“一键连接热点”。' : 'Hotspot configured. Tap Connect hotspot.');
      }
    } catch (e) { setNotice((e as Error).message); }
    finally { setPending(false); setStage(''); }
  };
  const apply = () => Alert.alert(zh ? '切换狗子网络' : 'Switch robot network',
    zh ? '将关闭狗子热点，连接所选 Wi-Fi。请先结束遥控与任务；手机随后会提示连接同一 Wi-Fi。' : 'The robot hotspot will close and join the selected Wi-Fi. Finish controls and tasks first; confirm joining the same Wi-Fi on your phone.', [
      { text: zh ? '取消' : 'Cancel', style: 'cancel' },
      { text: zh ? '应用' : 'Apply', onPress: () => void request(mode) },
    ]);
  const connectData = async (address: string) => {
    setStage(zh ? '正在连接狗端服务…' : 'Connecting robot services…');
    useRosStore.getState().setTransportType('foxglove');
    await useRosStore.getState().connectToUrl(address);
    const current = useRosStore.getState();
    if (current.connection.status !== 'connected' || !current.transport)
      throw new Error(current.connection.error || 'Connection failed');
    setStage(zh ? '正在确认控制服务…' : 'Checking control service…');
    await waitForRobotControl(current.transport);
    if (useRosStore.getState().transport !== current.transport) throw new Error('连接已更换 / Connection changed');
    setReady(true);
    setNotice(zh ? '连接就绪，可进入控制。' : 'Robot ready. Open controls.');
  };
  const quickConnect = async () => {
    if (pending) return;
    setPending(true); setNotice(''); setReady(false);
    try {
      await requestWifiPermission();
      let details = hotspot;
      if (transport instanceof BleTransport && connected) {
        setStage(zh ? '正在开启狗子热点…' : 'Preparing robot hotspot…');
        details = parseHotspotConnection(await transport.requestNetwork({ action: 'hotspot' }));
        setHotspot(details); setEndpoint(details.endpoint);
      }
      if (!details) throw new Error(zh ? '请先扫描并连接狗子蓝牙' : 'Connect robot Bluetooth first');
      setStage(zh ? '请在系统弹窗中确认连接热点…' : 'Confirm the system Wi-Fi connection prompt…');
      await robotBle!.joinWifi(details.ssid, details.password, new URL(details.endpoint).hostname);
      await connectData(details.endpoint);
    } catch (error) { setNotice((error as Error).message); }
    finally { setStage(''); setPending(false); }
  };
  const connectRemote = async () => {
    if (pending) return;
    setPending(true); setReady(false); setNotice('');
    try {
      const parsed = parseConnectionInput(remoteEndpoint);
      if (parsed.kind !== 'valid' || parsed.scheme !== 'wss')
        throw new Error(zh ? '请输入 wss:// 开头的公网连接地址。' : 'Enter a public address starting with wss://.');
      if (!remoteUser.trim() || !remoteToken.trim())
        throw new Error(zh ? '请填写公网网关的用户名和访问令牌。' : 'Enter the gateway username and access token.');
      usePairingStore.getState().save({ host: parsed.host, user: remoteUser.trim(), token: remoteToken.trim() });
      await connectData(formatConnectionUrl(parsed, 443));
    } catch (error) { setNotice((error as Error).message); }
    finally { setPending(false); setStage(''); }
  };
  const reconnectBluetooth = async (url: string) => {
    if (pending) return;
    setPending(true); setReady(false); setNotice('');
    setStage(zh ? '正在连接狗子蓝牙…' : 'Connecting robot Bluetooth…');
    try {
      useRosStore.getState().setTransportType('ble');
      await useRosStore.getState().connectToUrl(url);
      const current = useRosStore.getState();
      if (current.connection.status !== 'connected' || !(current.transport instanceof BleTransport))
        throw new Error(current.connection.error || (zh ? '蓝牙连接失败' : 'Bluetooth connection failed'));
      setNotice(zh ? '蓝牙已连接，可选择 Wi-Fi 或切换热点。' : 'Bluetooth connected. Select Wi-Fi or configure the hotspot.');
    } catch (error) { setNotice((error as Error).message); }
    finally { setPending(false); setStage(''); }
  };
  const bluetoothSetup = <View style={styles.form}>
    {savedBluetooth.map(device => <ProductButton compact key={device.url}
      label={`${zh ? '重新连接蓝牙' : 'Reconnect Bluetooth'} · ${device.name || device.url.slice(6)}`}
      icon="bluetooth" variant="secondary" disabled={pending} onPress={() => void reconnectBluetooth(device.url)} />)}
    <BluetoothConnect navigateOnConnect={false} />
  </View>;
  return <View style={styles.settings}>
    <SectionHeader title={zh ? '网络与传输' : 'Network & streaming'} />
    <View style={styles.modePicker}>
      <ProductButton compact label={zh ? '狗子热点' : 'Robot hotspot'} icon="radio-outline" variant={mode === 'hotspot' ? 'primary' : 'ghost'} disabled={pending} onPress={() => { setMode('hotspot'); setNotice(''); }} />
      <ProductButton compact label={zh ? '连接外部 Wi-Fi' : 'External Wi-Fi'} icon="wifi-outline" variant={mode === 'wifi' ? 'primary' : 'ghost'} disabled={pending} onPress={() => { setMode('wifi'); setNotice(''); }} />
      <ProductButton compact label={zh ? '公网连接' : 'Remote access'} icon="globe-outline" variant={mode === 'remote' ? 'primary' : 'ghost'} disabled={pending} onPress={() => { setMode('remote'); setReady(false); setNotice(''); }} />
    </View>
    {mode === 'hotspot' ? <ProductCard style={styles.panel}>
      <View style={styles.panelIntro}>
        <Text accessibilityRole="header" style={styles.panelTitle}>{zh ? '手机直连狗子' : 'Connect directly to robot'}</Text>
        <Text style={styles.description}>{zh ? '连接蓝牙后点击下方按钮，确认系统 Wi-Fi 弹窗即可。密码和地址自动填写。' : 'Connect Bluetooth, tap below, then confirm the system Wi-Fi prompt. Password and address are filled automatically.'}</Text>
      </View>
      {!ble && !hotspot && bluetoothSetup}
      <ProductButton label={pending ? (stage || (zh ? '正在配置…' : 'Configuring…')) : ready ? (zh ? '重新连接热点' : 'Reconnect hotspot') : (zh ? '一键连接热点' : 'Connect hotspot')}
        icon="wifi-outline" disabled={pending || (!ble && !hotspot)} onPress={() => void quickConnect()} />
      {hotspot && <View style={styles.detailBox}><Text selectable style={styles.detailText}>{zh ? '电脑连接同一热点：' : 'PC: join the same hotspot: '}{hotspot.ssid}{'\n'}{zh ? '热点密码：' : 'Password: '}{hotspot.password}{'\n'}{zh ? 'Foxglove 地址：' : 'Foxglove: '}{hotspot.endpoint}</Text></View>}
    </ProductCard> : mode === 'wifi' ? <ProductCard style={styles.panel}>
      <View style={styles.panelIntro}>
        <Text accessibilityRole="header" style={styles.panelTitle}>{zh ? '关闭热点，连接外部 Wi-Fi' : 'Close hotspot and join Wi-Fi'}</Text>
        <Text style={styles.description}>{zh ? '先通过蓝牙连接狗子，再选择网络并输入密码。狗子和手机将切换到同一个 Wi-Fi，连接地址自动填写。仅在狗子静止、任务结束后操作。' : 'Connect Bluetooth, select a network and enter its password. Robot and phone join the same Wi-Fi; the address is filled automatically. Switch only while idle.'}</Text>
      </View>
      {!ble && bluetoothSetup}
      <View style={styles.form}>
        {savedWifi.length > 0 && <>
          <Text style={styles.fieldLabel}>{zh ? '此手机已记住的 Wi-Fi' : 'Wi-Fi saved on this phone'}</Text>
          {savedWifi.map(network => <View key={network.ssid} style={styles.networkRow}>
            <ProductButton compact label={network.ssid} variant={ssid === network.ssid ? 'secondary' : 'ghost'} disabled={pending} onPress={() => selectWifi(network.ssid)} />
            <ProductButton compact label={zh ? '忘记' : 'Forget'} variant="ghost" disabled={pending} onPress={() => void forgetWifi(network.ssid)} />
          </View>)}
        </>}
        <ProductButton compact label={zh ? '扫描附近 Wi-Fi' : 'Scan nearby Wi-Fi'} variant="secondary" disabled={!ble || pending} onPress={() => void request('scan')} />
        {networks.filter(name => !savedWifi.some(n => n.ssid === name)).map(name => <ProductButton compact key={name} label={name} variant={ssid === name ? 'secondary' : 'ghost'} disabled={pending} onPress={() => selectWifi(name)} />)}
        <TextInput accessibilityLabel="Wi-Fi SSID" placeholder={zh ? 'Wi-Fi 名称' : 'Wi-Fi name'} placeholderTextColor={theme.colors.textMuted} style={styles.input} value={ssid} onChangeText={selectWifi} editable={!pending} autoCapitalize="none" autoCorrect={false} />
        <TextInput accessibilityLabel={zh ? 'Wi-Fi 密码' : 'Wi-Fi password'} placeholder={zh ? 'Wi-Fi 密码' : 'Wi-Fi password'} placeholderTextColor={theme.colors.textMuted} style={styles.input} value={password} onChangeText={setPassword} secureTextEntry editable={!pending} autoCapitalize="none" />
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>{zh ? '记住此 Wi-Fi' : 'Remember this Wi-Fi'}</Text>
          <Switch accessibilityLabel={zh ? '记住此 Wi-Fi' : 'Remember this Wi-Fi'} value={remember} onValueChange={setRemember} disabled={pending} trackColor={{ false: theme.colors.borderDefault, true: theme.colors.accentPrimary }} />
        </View>
        {!!wifiError && <Text style={{ color: theme.colors.statusError }}>{zh ? '未能读取或更新已记住的 Wi-Fi，请重试。' : 'Could not read or update saved Wi-Fi. Please retry.'}</Text>}
        {!!wifiError && !wifiLoaded && <ProductButton compact label={zh ? '重新读取 Wi-Fi 记录' : 'Reload saved Wi-Fi'} variant="secondary" disabled={pending} onPress={() => void useWifiStore.getState().load()} />}
        <ProductButton label={pending ? (stage || (zh ? '正在切换…' : 'Switching…')) : (zh ? '关闭热点并连接此 Wi-Fi' : 'Close hotspot and connect')} icon="wifi-outline" disabled={!ble || pending || !ssid || password.length < 8} onPress={apply} />
      </View>
    </ProductCard> : <ProductCard style={styles.panel}>
      <View style={styles.panelIntro}>
        <Text accessibilityRole="header" style={styles.panelTitle}>{zh ? '通过互联网连接狗子' : 'Connect to robot over the internet'}</Text>
        <Text style={styles.description}>{zh ? '无需连接狗子热点或蓝牙。狗子需已接入公网网关，手机可使用移动网络或 Wi-Fi；首次填写部署时提供的连接信息。' : 'No robot hotspot or Bluetooth required. The robot must already be connected to a public gateway. Use mobile data or Wi-Fi and enter the supplied connection details once.'}</Text>
      </View>
      <View style={styles.form}>
        <TextInput accessibilityLabel="Remote endpoint" placeholder="wss://robot.example.com" placeholderTextColor={theme.colors.textMuted} style={styles.input} value={remoteEndpoint} onChangeText={setRemoteEndpoint} editable={!pending} autoCapitalize="none" autoCorrect={false} />
        <TextInput accessibilityLabel="Remote username" placeholder={zh ? '网关用户名' : 'Gateway username'} placeholderTextColor={theme.colors.textMuted} style={styles.input} value={remoteUser} onChangeText={setRemoteUser} editable={!pending} autoCapitalize="none" autoCorrect={false} />
        <TextInput accessibilityLabel="Remote access token" placeholder={zh ? '访问令牌' : 'Access token'} placeholderTextColor={theme.colors.textMuted} style={styles.input} value={remoteToken} onChangeText={setRemoteToken} editable={!pending} secureTextEntry autoCapitalize="none" autoCorrect={false} />
        <ProductButton label={pending ? (stage || (zh ? '正在连接…' : 'Connecting…')) : (zh ? '连接公网服务' : 'Connect remote gateway')} icon="globe-outline" disabled={pending} onPress={() => void connectRemote()} />
      </View>
    </ProductCard>}
    {!!notice && <View style={[styles.detailBox, ready && styles.detailReady]}><Text selectable style={[styles.detailText, ready && styles.textReady]}>{notice}</Text></View>}
    {ready && connected && onConnected && <ProductButton label={zh ? '进入控制' : 'Open controls'} icon="game-controller-outline" onPress={onConnected} />}
    <ProductButton compact label={advanced ? (zh ? '收起手动连接' : 'Hide manual connection') : (zh ? '手动连接 / VPN' : 'Manual connection / VPN')} variant="ghost" disabled={pending} onPress={() => setAdvanced(!advanced)} />
    {advanced && <ProductCard style={styles.panel}>
      <View style={styles.form}>
        {snapshot && <Text style={styles.detailText}>{snapshot.connection} · {snapshot.addresses?.wlan0?.join(', ') || '—'}</Text>}
        <ProductButton compact label={zh ? '打开手机 Wi-Fi 设置' : 'Open phone Wi-Fi settings'} variant="secondary" onPress={() => void (Platform.OS === 'android' ? Linking.sendIntent('android.settings.WIFI_SETTINGS') : Linking.openSettings()).catch(e => setNotice(String(e)))} />
        <Text style={styles.fieldLabel}>{zh ? 'Wi-Fi / 远程 VPN 地址' : 'Wi-Fi / remote VPN address'}</Text>
        <TextInput accessibilityLabel="Robot network endpoint" style={styles.input} value={endpoint} onChangeText={setEndpoint} autoCapitalize="none" autoCorrect={false} />
        <ProductButton label={zh ? '连接数据通道' : 'Connect data channel'} icon="link-outline" disabled={pending} onPress={async () => {
          setPending(true); setReady(false); setNotice('');
          try { await connectData(endpoint); }
          catch (error) { setNotice((error as Error).message); }
          finally { setPending(false); setStage(''); }
        }} />
        <Text style={styles.description}>{zh ? '此处用于局域网或已配置的 VPN 地址；通过公网网关连接请使用上方“公网连接”。SIM 套餐余量以运营商为准。' : 'Use a LAN or configured VPN address here. For a public gateway, select Remote access above. Carrier quota is provided by your operator.'}</Text>
      </View>
    </ProductCard>}
    <TransmissionSettings />
    <ProductCard><TrafficPanel /></ProductCard>
  </View>;
}

export function TransmissionSettings() {
  const { theme, styles } = useThemeStyles(createStyles);
  const zh = useSettingsStore(s => s.language) === 'zh';
  const video = useSettingsStore(s => s.videoEnabled);
  const cloud = useSettingsStore(s => s.cloudEnabled);
  return <ProductCard style={styles.transmission}>
    {([
      [zh ? '接收视频' : 'Receive video', video, useSettingsStore.getState().setVideoEnabled],
      [zh ? '接收点云' : 'Receive point cloud', cloud, useSettingsStore.getState().setCloudEnabled],
    ] as const).map(([label, value, change]) => <View key={label} style={styles.transmissionRow}>
      <Text style={styles.switchLabel}>{label}</Text>
      <Switch accessibilityLabel={label} value={value} onValueChange={change} trackColor={{ false: theme.colors.borderDefault, true: theme.colors.accentPrimary }} />
    </View>)}
    <Text style={styles.transmissionHint}>{zh
      ? '每次启动 App 时，视频和点云默认关闭，可按需开启。狗端建图、避障和录包照常运行。'
      : 'Video and point cloud start off each session. Enable them as needed. Robot mapping, obstacle avoidance and bag recording continue.'}</Text>
  </ProductCard>;
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  settings: { gap: 12 },
  modePicker: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 5, padding: 5, borderRadius: theme.radius.md,
    borderWidth: 1, borderColor: theme.colors.borderSubtle, backgroundColor: theme.colors.bgInset,
  },
  panel: { gap: 12 },
  panelIntro: { gap: 5 },
  panelTitle: { ...theme.typography.headingMd, color: theme.colors.textPrimary },
  description: { ...theme.typography.bodySm, color: theme.colors.textSecondary },
  form: { gap: 9 },
  fieldLabel: { ...theme.typography.labelSm, fontWeight: '600', color: theme.colors.textSecondary },
  input: {
    ...theme.typography.bodySm, color: theme.colors.textPrimary, backgroundColor: theme.colors.bgInset,
    minHeight: 46, paddingHorizontal: 12, paddingVertical: 9, borderRadius: theme.radius.md,
    borderWidth: 1, borderColor: theme.colors.borderSubtle,
  },
  networkRow: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 4,
    borderRadius: theme.radius.md, backgroundColor: theme.colors.bgInset, paddingHorizontal: 3,
  },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, minHeight: 44 },
  switchLabel: { ...theme.typography.bodySm, fontWeight: '600', flex: 1, color: theme.colors.textPrimary },
  detailBox: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: theme.radius.md, backgroundColor: theme.colors.bgInset },
  detailText: { ...theme.typography.bodySm, color: theme.colors.textSecondary },
  detailReady: { backgroundColor: theme.colors.statusConnectedGlow },
  textReady: { color: theme.colors.statusConnected },
  transmission: { paddingVertical: 8, gap: 0 },
  transmissionRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, minHeight: 45,
    borderBottomWidth: 1, borderBottomColor: theme.colors.borderSubtle,
  },
  transmissionHint: { ...theme.typography.bodySm, color: theme.colors.textSecondary, paddingTop: 10, paddingBottom: 4 },
});
