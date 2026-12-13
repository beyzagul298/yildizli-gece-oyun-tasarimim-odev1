// ============================================================
// Yıldızlı Gece — Oyun Salonu (Expo / React Native)
// Tek dosya: Expo Snack'e (snack.expo.dev) App.js olarak yapıştırın.
// Gerekli paketler: @react-native-async-storage/async-storage, expo-haptics,
//                   react-native-safe-area-context
// ============================================================
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';

// ------------------------------------------------------------
// OYUN BİLGİSİ
// ------------------------------------------------------------
const OYUN = {
  kod: 'yildizli-gece', ad: 'Yıldızlı Gece', simge: '🌌', vurgu: '#F5C542',
  kisa: 'Blokları eşleştir, Van Gogh tablosunu boya',
  kurallar: [
    'Yan yana duran iki bloğu değiştirmek için birine dokunup komşusuna dokun (ya da parmağınla kaydır).',
    'Aynı renkten 3 ya da daha fazla blok yan yana veya alt alta gelirse patlar ve aşağıdaki tuvale fırça darbeleri düşer.',
    'Blokların düşmesiyle oluşan zincirleme eşleşmeler de tabloyu boyar.',
    'Eşleşme yapmayan hamle sayılmaz. 40 hamlede Van Gogh\'un Yıldızlı Gece tablosunu tamamla.',
    'Puan: boyadığın yüzde + tamamlarsan bonus + artan her hamle için 20 puan.',
  ],
  kavram: 'İki boyutlu dizi, satır/sütun tarama, yer çekimi ve zincirleme (cascade) mantığı',
};

// ------------------------------------------------------------
// SUPABASE (İSTEĞE BAĞLI): bu iki satırı doldurursanız skorlar bütün sınıfla paylaşılır.
// Boş bırakırsanız skorlar sadece bu telefonda tutulur. Sadece publishable key yazın.
// ------------------------------------------------------------
const SUPABASE_URL = 'https://yrkrnodydreoizxjvgjf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_9nwkz2E5nDAXgu954sKA0w_BQhIE1cE';

// ============================================================
// ORTAK KABUK (bütün oyunlarda aynı): tema, skor tablosu, sonuç penceresi
// ============================================================
const T = {
  zemin: '#12102A', kart: '#1E1A40', kart2: '#28234F', kenar: 'rgba(255,255,255,0.08)',
  metin: '#F4F2FF', metin2: '#B9B4DA', metin3: '#837EA8', vurgu: OYUN.vurgu,
  iyi: '#34D399', kotu: '#FB7185', uyari: '#FBBF24',
};
const supabaseHazir = () => !SUPABASE_URL.includes('PROJE-KIMLIGINIZ') && !SUPABASE_KEY.includes('BURAYA');
async function rpc(ad, govde) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${ad}`, {
    method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(govde),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error((j && j.message) || 'Sunucu hatası: ' + r.status);
  return j;
}
const YEREL = 'skorlar-' + OYUN.kod;
async function yerelListe() { try { return JSON.parse((await AsyncStorage.getItem(YEREL)) || '[]'); } catch { return []; } }
const skorlar = {
  async kaydet(oyuncu, puan) {
    if (supabaseHazir()) return rpc('skor_kaydet', { p_oyun: OYUN.kod, p_oyuncu: oyuncu, p_puan: puan });
    const l = await yerelListe(); const kayit = { oyuncu, puan, zaman: Date.now() };
    l.push(kayit); l.sort((a, b) => b.puan - a.puan);
    await AsyncStorage.setItem(YEREL, JSON.stringify(l.slice(0, 50))).catch(() => {});
    return { sira: l.indexOf(kayit) + 1 };
  },
  async liste() {
    if (supabaseHazir()) return rpc('skor_listesi', { p_oyun: OYUN.kod });
    return (await yerelListe()).slice(0, 10);
  },
};
// Titreşim: desteklemeyen cihazda (ör. web) sessizce geçer
function titret(tur) {
  const p = tur === 'basari' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    : tur === 'hata' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    : tur === 'secim' ? Haptics.selectionAsync() : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  p.catch(() => {});
}
const rastgele = (n) => Math.floor(Math.random() * n);
const karistir = (d) => { const a = [...d]; for (let i = a.length - 1; i > 0; i--) { const j = rastgele(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function Dugme({ yazi, onPress, tur = 'ana', kucuk, devre, stil, etiket }) {
  const arka = tur === 'ana' ? T.vurgu : tur === 'tehlike' ? T.kotu : T.kart2;
  return (
    <Pressable onPress={devre ? undefined : onPress} accessibilityLabel={etiket || yazi} role="button"
      style={({ pressed }) => [k.dugme, kucuk && k.dugmeKucuk, { backgroundColor: arka, opacity: devre ? 0.45 : pressed ? 0.8 : 1 }, stil]}>
      <Text style={[k.dugmeYazi, kucuk && { fontSize: 14 }, tur === 'ana' && { color: '#120F26' }]}>{yazi}</Text>
    </Pressable>
  );
}

export default function App() {
  return <SafeAreaProvider><Kabuk /></SafeAreaProvider>;
}

function Kabuk() {
  const [anahtar, setAnahtar] = useState(0);
  const [sonuc, setSonuc] = useState(null);
  const [skorAcik, setSkorAcik] = useState(false);
  const [bilgiAcik, setBilgiAcik] = useState(false);
  const bitir = useCallback((puan, baslik, alt) => { setSonuc({ puan: Math.max(0, Math.round(puan)), baslik, alt }); }, []);
  return (
    <SafeAreaView style={k.kok} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar style="light" />
      <View style={k.ust}>
        <Text style={k.simge}>{OYUN.simge}</Text>
        <View style={{ flex: 1 }}>
          <Text style={k.baslik} numberOfLines={1}>{OYUN.ad}</Text>
          <Text style={k.altBaslik} numberOfLines={1}>{OYUN.kisa}</Text>
        </View>
        <Pressable onPress={() => setBilgiAcik(true)} style={k.yuvarlak} accessibilityLabel="Nasıl oynanır"><Text style={k.yuvarlakYazi}>?</Text></Pressable>
        <Pressable onPress={() => setSkorAcik(true)} style={k.yuvarlak} accessibilityLabel="Skor tablosu"><Text style={k.yuvarlakYazi}>🏆</Text></Pressable>
      </View>
      <View style={{ flex: 1 }}>
        <Oyun key={anahtar} bitir={bitir} />
      </View>
      <SonucPenceresi sonuc={sonuc} onTekrar={() => { setSonuc(null); setAnahtar((a) => a + 1); }}
        onKapat={() => setSonuc(null)} onSkorlar={() => { setSonuc(null); setSkorAcik(true); }} />
      <SkorTablosu acik={skorAcik} onKapat={() => setSkorAcik(false)} />
      <Pencere acik={bilgiAcik} onKapat={() => setBilgiAcik(false)} baslik="Nasıl oynanır?">
        {OYUN.kurallar.map((x, i) => <Text key={i} style={k.madde}>•  {x}</Text>)}
        <Text style={[k.madde, { color: T.metin3, marginTop: 10 }]}>Öğrettiği kavram: {OYUN.kavram}</Text>
        <Dugme yazi="Anladım" onPress={() => setBilgiAcik(false)} stil={{ marginTop: 14 }} />
      </Pencere>
    </SafeAreaView>
  );
}

function Pencere({ acik, onKapat, baslik, children }) {
  return (
    <Modal visible={acik} transparent animationType="fade" onRequestClose={onKapat}>
      <View style={k.perde}>
        <View style={k.pencere}>
          <Text style={k.pencereBaslik}>{baslik}</Text>
          <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ paddingBottom: 4 }}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function SonucPenceresi({ sonuc, onTekrar, onKapat, onSkorlar }) {
  const [ad, setAd] = useState('');
  const [durum, setDurum] = useState('');
  const [kaydedildi, setKaydedildi] = useState(false);
  useEffect(() => {
    if (!sonuc) return;
    setDurum(''); setKaydedildi(false);
    AsyncStorage.getItem('oyuncu-adi').then((v) => v && setAd(v)).catch(() => {});
  }, [sonuc]);
  async function kaydet() {
    const temiz = ad.trim();
    if (temiz.length < 2) return setDurum('En az 2 harflik bir ad yazın.');
    setDurum('Kaydediliyor…');
    try {
      AsyncStorage.setItem('oyuncu-adi', temiz).catch(() => {});
      const r = await skorlar.kaydet(temiz.slice(0, 20), sonuc.puan);
      setKaydedildi(true); titret('basari');
      setDurum(r && r.sira ? `Kaydedildi! Sıralamada ${r.sira}. oldun.` : 'Kaydedildi!');
    } catch (e) { setDurum('Kaydedilemedi: ' + e.message); }
  }
  return (
    <Pencere acik={!!sonuc} onKapat={onKapat} baslik={sonuc ? sonuc.baslik : ''}>
      {sonuc && (
        <>
          {!!sonuc.alt && <Text style={[k.madde, { textAlign: 'center' }]}>{sonuc.alt}</Text>}
          <Text style={k.buyukPuan} testID="sonucPuan">{sonuc.puan}</Text>
          <Text style={[k.madde, { textAlign: 'center', color: T.metin3 }]}>puan</Text>
          {!kaydedildi && (
            <TextInput value={ad} onChangeText={setAd} placeholder="Adın" placeholderTextColor={T.metin3} maxLength={20}
              style={k.girdi} testID="adGirdi" onSubmitEditing={kaydet} />
          )}
          {!!durum && <Text style={[k.madde, { textAlign: 'center', marginTop: 6 }]}>{durum}</Text>}
          <View style={{ gap: 8, marginTop: 12 }}>
            {!kaydedildi && <Dugme yazi="Skoru kaydet" onPress={kaydet} />}
            <Dugme yazi="Tekrar oyna" onPress={onTekrar} tur={kaydedildi ? 'ana' : 'ikincil'} />
            <Dugme yazi="Skor tablosu" onPress={onSkorlar} tur="ikincil" />
          </View>
        </>
      )}
    </Pencere>
  );
}

function SkorTablosu({ acik, onKapat }) {
  const [liste, setListe] = useState(null);
  const [hata, setHata] = useState('');
  useEffect(() => {
    if (!acik) return;
    setListe(null); setHata('');
    skorlar.liste().then((l) => setListe(l || [])).catch((e) => { setHata(e.message); setListe([]); });
  }, [acik]);
  return (
    <Pencere acik={acik} onKapat={onKapat} baslik="🏆 Skor tablosu">
      <Text style={[k.madde, { color: T.metin3, marginBottom: 8 }]}>{supabaseHazir() ? 'Bütün sınıfın skorları (Supabase)' : 'Bu telefondaki skorlar'}</Text>
      {!liste && <Text style={k.madde}>Yükleniyor…</Text>}
      {!!hata && <Text style={[k.madde, { color: T.kotu }]}>{hata}</Text>}
      {liste && !liste.length && !hata && <Text style={k.madde}>Henüz skor yok. İlk sen ol!</Text>}
      {liste && liste.map((x, i) => (
        <View key={i} style={k.skorSatir}>
          <Text style={[k.skorSira, i < 3 && { color: T.vurgu }]}>{i + 1}</Text>
          <Text style={k.skorAd} numberOfLines={1}>{x.oyuncu}</Text>
          <Text style={k.skorPuan}>{x.puan}</Text>
        </View>
      ))}
      <Dugme yazi="Kapat" onPress={onKapat} tur="ikincil" stil={{ marginTop: 14 }} />
    </Pencere>
  );
}

const k = StyleSheet.create({
  kok: { flex: 1, backgroundColor: T.zemin },
  ust: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: T.kenar },
  simge: { fontSize: 30 },
  baslik: { color: T.metin, fontSize: 20, fontWeight: '800' },
  altBaslik: { color: T.metin3, fontSize: 12 },
  yuvarlak: { width: 40, height: 40, borderRadius: 14, backgroundColor: T.kart, borderWidth: 1, borderColor: T.kenar, alignItems: 'center', justifyContent: 'center' },
  yuvarlakYazi: { color: T.metin, fontSize: 17, fontWeight: '800' },
  dugme: { paddingVertical: 14, paddingHorizontal: 18, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  dugmeKucuk: { paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12 },
  dugmeYazi: { color: T.metin, fontWeight: '800', fontSize: 16 },
  perde: { flex: 1, backgroundColor: 'rgba(6,5,20,0.7)', justifyContent: 'center', padding: 20 },
  pencere: { backgroundColor: T.kart, borderRadius: 24, padding: 20, borderWidth: 1, borderColor: T.kenar, width: '100%', maxWidth: 440, alignSelf: 'center' },
  pencereBaslik: { color: T.metin, fontSize: 21, fontWeight: '800', marginBottom: 10, textAlign: 'center' },
  madde: { color: T.metin2, fontSize: 15, lineHeight: 22 },
  buyukPuan: { color: T.vurgu, fontSize: 56, fontWeight: '900', textAlign: 'center', marginTop: 6 },
  girdi: { marginTop: 12, backgroundColor: T.zemin, borderRadius: 14, borderWidth: 1, borderColor: T.kenar, color: T.metin, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  skorSatir: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: T.kenar, gap: 10 },
  skorSira: { width: 26, color: T.metin3, fontWeight: '900', fontSize: 16 },
  skorAd: { flex: 1, color: T.metin, fontSize: 15, fontWeight: '600' },
  skorPuan: { color: T.metin, fontSize: 16, fontWeight: '900' },
});

// ============================================================
// OYUNA ÖZEL KOD
// ============================================================
const SUT = 6, SAT = 5;                  // blok ekranı: 6 sütun x 5 satır
const RENKLER = [
  { ren: '#F2C230', iz: '●', ad: 'sarı' },
  { ren: '#2F6FD0', iz: '▲', ad: 'mavi' },
  { ren: '#E8743B', iz: '■', ad: 'turuncu' },
  { ren: '#3FA876', iz: '◆', ad: 'yeşil' },
  { ren: '#CFE0F5', iz: '★', ad: 'açık mavi' },
];
const HAMLE_HAKKI = 40;
const TW = 24, TH = 16, TOPLAM = TW * TH; // tuval: 24 x 16 fırça darbesi
const BLOK_BASINA = 2;                    // patlayan her blok tuvalde 2 kare boyar (192 blok = tüm tablo)

// ---- Tablo: Van Gogh — Yıldızlı Gece (1889), kodla çizilmiş mozaik ----
const SKY = ['#0A1A47', '#10286B', '#1B3F94', '#2F63B8', '#6FA8DC'];
const YILDIZ = [[6, 2], [9, 1], [13, 3], [16, 6], [10, 6], [19, 3], [7, 5]];
const EVLER = [[5, 7], [9, 11], [13, 14], [16, 19]];
function boya(c, r) {
  // gökyüzü: dalgalı akıntılar + ortada büyük girdap
  let d = Math.sin(c * 0.55 + Math.sin(r * 0.5) * 2) + Math.sin(r * 0.8 - c * 0.3) * 0.6 - 0.7;
  const gd = Math.hypot(c - 12, (r - 5.5) * 1.3);
  if (gd < 5.2) d = Math.sin(Math.atan2(r - 5.5, c - 12) * 2 + gd * 1.3) * 1.2 + 0.6;
  let col = SKY[Math.max(0, Math.min(4, Math.floor(((d + 2) / 4) * 5)))];
  // yıldızlar (çekirdek + hale)
  for (const [sc, sr] of YILDIZ) {
    const m = Math.hypot(c - sc, r - sr);
    if (m <= 0.8) col = '#FFF6B0'; else if (m <= 1.5) col = '#F5D547'; else if (m <= 2.3) col = '#7FB0E8';
  }
  // hilal ay
  const ay = Math.hypot(c - 21, r - 2), oy = Math.hypot(c - 21.9, r - 1.4);
  if (ay <= 2.8) col = '#5E8FD0';
  if (ay <= 1.9 && oy > 1.7) col = '#F9DF5A';
  // tepeler ve köy zemini
  const sirt = 10.2 + 1.6 * Math.sin(c * 0.5 + 1);
  if (r >= sirt) col = (c + r) % 3 === 0 ? '#2B5A7A' : '#1D3C63';
  if (r >= 13) col = (c * 7 + r * 3) % 5 === 0 ? '#14284A' : '#0F1E3B';
  // evler ve ışıklı pencereler
  for (const [c0, c1] of EVLER) {
    if (c >= c0 && c <= c1 && r >= 12) {
      col = r === 12 ? '#2D3A6B' : '#1B2650';
      if (r === 13 && c === (c0 + c1) >> 1) col = '#F7D154';
      if (r === 14 && c1 - c0 >= 2 && c === c1) col = '#F7D154';
    }
  }
  if (c === 15 && r >= 8) col = r === 8 ? '#2D3A6B' : '#1B2650'; // kilise kulesi
  // selvi ağacı
  const w = r < 2 ? -1 : r < 4 ? 0.5 : r < 8 ? 1.2 : 1.9;
  const cx = 3 + Math.sin(r * 0.9) * 0.5;
  if (Math.abs(c - cx) <= w) col = (c + r) % 2 ? '#0B2A1F' : '#17462F';
  return col;
}
const TABLO = Array.from({ length: TOPLAM }, (_, i) => boya(i % TW, Math.floor(i / TW)));

// ---- Blok mantığı ----
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = () => rastgele(RENKLER.length);
function eslesenler(t) {
  const m = new Set();
  for (let r = 0; r < SAT; r++) for (let c = 0; c < SUT - 2; c++) {
    const i = r * SUT + c, v = t[i];
    if (v != null && v === t[i + 1] && v === t[i + 2]) { m.add(i); m.add(i + 1); m.add(i + 2); }
  }
  for (let c = 0; c < SUT; c++) for (let r = 0; r < SAT - 2; r++) {
    const i = r * SUT + c, v = t[i];
    if (v != null && v === t[i + SUT] && v === t[i + 2 * SUT]) { m.add(i); m.add(i + SUT); m.add(i + 2 * SUT); }
  }
  return m;
}
function komsuMu(a, b) {
  const ra = Math.floor(a / SUT), ca = a % SUT, rb = Math.floor(b / SUT), cb = b % SUT;
  return Math.abs(ra - rb) + Math.abs(ca - cb) === 1;
}
function hamleVar(t) {
  for (let i = 0; i < SUT * SAT; i++) {
    const c = i % SUT, r = Math.floor(i / SUT);
    for (const j of [c < SUT - 1 ? i + 1 : -1, r < SAT - 1 ? i + SUT : -1]) {
      if (j < 0) continue;
      const x = [...t]; [x[i], x[j]] = [x[j], x[i]];
      if (eslesenler(x).size) return true;
    }
  }
  return false;
}
function yeniTahta() {
  for (;;) {
    const t = Array.from({ length: SUT * SAT }, rnd);
    if (!eslesenler(t).size && hamleVar(t)) return t;
  }
}
// Boşalan yerlere üstteki bloklar düşer, üst taraf yeni bloklarla dolar
function dus(t) {
  const y = [...t];
  for (let c = 0; c < SUT; c++) {
    const kol = [];
    for (let r = SAT - 1; r >= 0; r--) if (y[r * SUT + c] != null) kol.push(y[r * SUT + c]);
    for (let r = SAT - 1, j = 0; r >= 0; r--, j++) y[r * SUT + c] = j < kol.length ? kol[j] : rnd();
  }
  return y;
}

const Tuval = memo(function Tuval({ rank, acilan, hucre }) {
  const satirlar = [];
  for (let r = 0; r < TH; r++) {
    const h = [];
    for (let c = 0; c < TW; c++) {
      const i = r * TW + c;
      const boyali = rank[i] < acilan;
      h.push(<View key={c} style={{ width: hucre, height: hucre, backgroundColor: boyali ? TABLO[i] : (c + r) % 2 ? '#1E1A40' : '#231F4A' }} />);
    }
    satirlar.push(<View key={r} style={{ flexDirection: 'row' }}>{h}</View>);
  }
  return <View style={s.tuval} accessibilityLabel="Van Gogh Yıldızlı Gece tuvali">{satirlar}</View>;
});

function Oyun({ bitir }) {
  const [tahta, setTahta] = useState(yeniTahta);
  const [secili, setSecili] = useState(null);
  const [patlayan, setPatlayan] = useState(() => new Set());
  const [acilan, setAcilan] = useState(0);
  const [hamle, setHamle] = useState(HAMLE_HAKKI);
  const [zincir, setZincir] = useState(0);
  const tahtaRef = useRef(tahta), acilanRef = useRef(0), hamleRef = useRef(HAMLE_HAKKI);
  const mesgul = useRef(false), canli = useRef(true), baslangic = useRef(null);
  const { width, height } = useWindowDimensions();

  // Tuvaldaki karelerin hangi sırayla boyanacağı (her oyunda farklı)
  const rank = useMemo(() => {
    const sira = karistir([...Array(TOPLAM).keys()]); const r = new Array(TOPLAM);
    sira.forEach((h, p) => { r[h] = p; }); return r;
  }, []);

  const alan = Math.min(width, 440) - 32;
  const hucre = Math.max(8, Math.min(16, Math.floor(alan / TW)));
  const bos = height - 72 - 90 - 32 - 24 - 24 - 40 - hucre * TH; // blok ekranına kalan yükseklik
  const blok = Math.max(36, Math.min(54, Math.floor((alan - 5 * (SUT - 1)) / SUT), Math.floor((bos - 4 * 5) / SAT)));
  const yuzde = Math.floor((acilan / TOPLAM) * 100);

  useEffect(() => { canli.current = true; return () => { canli.current = false; }; }, []);
  const guncelle = (t) => { tahtaRef.current = t; setTahta(t); };

  function sonuclandir() {
    const tam = acilanRef.current >= TOPLAM, kalan = hamleRef.current;
    const puan = Math.round((acilanRef.current / TOPLAM) * 500) + (tam ? 200 + kalan * 20 : 0);
    if (tam) bitir(puan, 'Tablo tamamlandı! 🌌', `Yıldızlı Gece'yi ${kalan} hamle artırarak boyadın`);
    else bitir(puan, 'Hamlen bitti', `Tablonun %${Math.floor((acilanRef.current / TOPLAM) * 100)}'ini boyadın`);
  }

  async function degistir(a, b) {
    if (mesgul.current || hamleRef.current <= 0) return;
    mesgul.current = true; setSecili(null);
    let t = [...tahtaRef.current]; [t[a], t[b]] = [t[b], t[a]];
    guncelle(t);
    let m = eslesenler(t);
    if (!m.size) { // eşleşme yok: blokları geri koy, hamle sayılmaz
      titret('hata'); await sleep(220);
      if (!canli.current) return;
      const g = [...t]; [g[a], g[b]] = [g[b], g[a]]; guncelle(g);
      mesgul.current = false; return;
    }
    hamleRef.current -= 1; setHamle(hamleRef.current);
    let kademe = 0;
    while (m.size && canli.current) {
      kademe += 1; setZincir(kademe);
      setPatlayan(m); titret(kademe > 1 ? 'basari' : 'secim');
      await sleep(240); if (!canli.current) return;
      acilanRef.current = Math.min(TOPLAM, acilanRef.current + m.size * BLOK_BASINA); setAcilan(acilanRef.current);
      const bosT = [...t]; m.forEach((i) => { bosT[i] = null; });
      setPatlayan(new Set()); guncelle(bosT);
      await sleep(160); if (!canli.current) return;
      if (acilanRef.current >= TOPLAM) break;
      t = dus(bosT); guncelle(t);
      await sleep(220); if (!canli.current) return;
      m = eslesenler(t);
    }
    setZincir(0);
    if (acilanRef.current >= TOPLAM) { titret('basari'); await sleep(700); if (canli.current) sonuclandir(); return; }
    if (hamleRef.current <= 0) { await sleep(400); if (canli.current) sonuclandir(); return; }
    if (!hamleVar(t)) { t = yeniTahta(); guncelle(t); } // hamle kalmadıysa blokları karıştır
    mesgul.current = false;
  }

  // Dokunma: seç + komşuya dokun, ya da parmağı/fareyi kaydır (tahtanın tamamı tek bir dokunma alanı)
  const kutu = useRef(null), konum = useRef({ x: 0, y: 0 }), birakRef = useRef(null);
  birakRef.current = (g) => {
    if (mesgul.current) return;
    const adim = blok + 5;
    const c = Math.floor((g.x0 - konum.current.x - 9) / adim), r = Math.floor((g.y0 - konum.current.y - 9) / adim);
    if (c < 0 || c >= SUT || r < 0 || r >= SAT) return;
    const i = r * SUT + c;
    if (Math.max(Math.abs(g.dx), Math.abs(g.dy)) > 12) { // kaydırma
      let hr = r, hc = c;
      if (Math.abs(g.dx) > Math.abs(g.dy)) hc += g.dx > 0 ? 1 : -1; else hr += g.dy > 0 ? 1 : -1;
      if (hr < 0 || hr >= SAT || hc < 0 || hc >= SUT) return;
      return degistir(i, hr * SUT + hc);
    }
    if (secili == null) { setSecili(i); titret('secim'); }      // dokunma
    else if (secili === i) setSecili(null);
    else if (komsuMu(secili, i)) degistir(secili, i);
    else { setSecili(i); titret('secim'); }
  };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { if (kutu.current) kutu.current.measure((x, y, w, h, px, py) => { konum.current = { x: px, y: py }; }); },
    onPanResponderRelease: (e, g) => birakRef.current && birakRef.current(g),
  })).current;

  return (
    <View style={{ flex: 1, padding: 16, gap: 12, alignItems: 'center' }}>
      <View style={s.bilgi}>
        <Text style={s.bilgiYazi}>🖌️ {hamle} hamle</Text>
        <Text style={[s.bilgiYazi, zincir > 1 && { color: T.vurgu }]}>{zincir > 1 ? `✨ ${zincir}x zincir!` : ''}</Text>
        <Text style={s.bilgiYazi}>🎨 %{yuzde}</Text>
      </View>
      <View style={[s.cubuk, { width: alan }]}><View style={[s.cubukDolgu, { width: `${yuzde}%` }]} /></View>

      <View ref={kutu} collapsable={false} {...pan.panHandlers} style={[s.izgara, { width: blok * SUT + 5 * (SUT - 1) + 18 }]}>
        {tahta.map((v, i) => (
          <View key={i} accessibilityLabel={v == null ? 'boş' : `${RENKLER[v].ad} blok`}
            style={[s.blok, { width: blok, height: blok, backgroundColor: v == null ? 'transparent' : RENKLER[v].ren },
              secili === i && s.secili, patlayan.has(i) && { opacity: 0.25, transform: [{ scale: 1.12 }] }]}>
            {v != null && <Text style={[s.iz, { fontSize: blok * 0.4 }]}>{RENKLER[v].iz}</Text>}
          </View>
        ))}
      </View>

      <Tuval rank={rank} acilan={acilan} hucre={hucre} />
      <Text style={s.not}>Vincent van Gogh · Yıldızlı Gece (1889)</Text>
    </View>
  );
}

const s = StyleSheet.create({
  bilgi: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', maxWidth: 420 },
  bilgiYazi: { color: T.metin, fontWeight: '800', fontSize: 15 },
  cubuk: { height: 6, borderRadius: 3, backgroundColor: T.kart2, overflow: 'hidden', maxWidth: 420 },
  cubukDolgu: { height: 6, backgroundColor: T.vurgu },
  izgara: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, padding: 8, borderRadius: 18, backgroundColor: T.kart, borderWidth: 1, borderColor: T.kenar, ...Platform.select({ web: { userSelect: 'none', cursor: 'pointer' }, default: {} }) },
  blok: { borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  secili: { borderWidth: 3, borderColor: '#FFFFFF' },
  iz: { color: 'rgba(0,0,0,0.28)', fontWeight: '900' },
  tuval: { borderWidth: 4, borderColor: '#7A5A2E', borderRadius: 4, overflow: 'hidden', backgroundColor: T.kart },
  not: { color: T.metin3, fontSize: 13, textAlign: 'center' },
});