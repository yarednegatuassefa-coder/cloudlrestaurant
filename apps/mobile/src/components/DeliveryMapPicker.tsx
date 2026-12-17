import { useMemo, useRef } from "react";
import { Text, View, StyleSheet } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";

type Props = {
  latitude: number | null;
  longitude: number | null;
  onSelect: (latitude: number, longitude: number) => void;
  language: "en" | "am";
};

const html = (latitude: number | null, longitude: number | null, language: "en" | "am") => {
  const lat = latitude ?? 9.03;
  const lng = longitude ?? 38.74;
  const initial = latitude !== null && longitude !== null
    ? `L.marker([${lat},${lng}],{draggable:true}).addTo(map).on('dragend',e=>send(e.target.getLatLng()));`
    : "";
  const prompt = language === "am" ? "በካርታው ላይ የማድረሻ ቦታዎን ይንኩ።" : "Tap the map to place your delivery pin. Drag it to adjust.";
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"><style>html,body,#map{height:100%;margin:0} .leaflet-control-attribution{font-size:9px}</style></head><body><div id="map"></div><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><script>
const map=L.map('map').setView([${lat},${lng}],${latitude===null?12:16});
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);
let marker=null;
function send(p){if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify({latitude:p.lat,longitude:p.lng}));}
map.on('click',e=>{if(marker)marker.setLatLng(e.latlng);else marker=L.marker(e.latlng,{draggable:true}).addTo(map).on('dragend',e=>send(e.target.getLatLng()));send(e.latlng);});
${initial}
</script></body></html>`;
};

export function DeliveryMapPicker({ latitude, longitude, onSelect, language }: Props) {
  const web = useRef<WebView>(null);
  const source = useMemo(() => ({ html: html(latitude, longitude, language) }), [latitude, longitude, language]);
  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const value = JSON.parse(event.nativeEvent.data) as { latitude?: unknown; longitude?: unknown };
      if (typeof value.latitude === "number" && typeof value.longitude === "number"
        && Number.isFinite(value.latitude) && Number.isFinite(value.longitude)
        && value.latitude >= -90 && value.latitude <= 90
        && value.longitude >= -180 && value.longitude <= 180) {
        onSelect(value.latitude, value.longitude);
      }
    } catch { /* Ignore malformed WebView messages. */ }
  };
  return <View style={styles.wrap}>
    <Text style={styles.hint}>{language === "am" ? "በካርታው ላይ የማድረሻ ቦታዎን ይምረጡ። ትክክለኛውን ቦታ ለማስተካከል ፒኑን ይጎትቱ።" : "Choose your delivery point on the map. Drag the pin to refine the location."}</Text>
    <WebView ref={web} originWhitelist={["*"]} source={source} onMessage={onMessage} javaScriptEnabled domStorageEnabled style={styles.map} />
    <Text style={styles.coordinates}>{latitude !== null && longitude !== null ? `${latitude.toFixed(6)}, ${longitude.toFixed(6)}` : (language === "am" ? "እስካሁን ቦታ አልተመረጠም" : "No map location selected yet")}</Text>
  </View>;
}
const styles = StyleSheet.create({
  wrap:{gap:7},hint:{fontSize:11,lineHeight:16,color:"#65736A"},map:{height:260,borderRadius:12,overflow:"hidden"},coordinates:{fontSize:10,color:"#65736A"}
});
