
# ParkirAR - Smart Parking Simulator

## Identitas Mahasiswa

- Nama: Faila Syifa
- NIM: 42240181
- Kelas: 5A-2024
- Program Studi: S1 Rekayasa Perangkat Lunak
- Institusi: STMIK IKMI Cirebon
- Mata Kuliah: Augmented Reality Advanced
- Mini Projek: 1
- Topik: 19 - AR Simulasi Parkir & Dimensi Mobil
- Sektor: Transportasi

## Deskripsi Aplikasi

ParkirAR merupakan aplikasi simulasi parkir berbasis WebAR
menggunakan PlayCanvas untuk membantu pengguna mengetahui
kecocokan dimensi mobil terhadap ukuran garasi melalui
visualisasi model 3D dan garis batas aman jarak.

## Fitur Utama

- Visualisasi mobil 3D
- Skala terkunci 1:1 dan 1:10
- Grid lantai
- Slider panjang dan lebar garasi
- Garis batas aman 30 cm
- Indikator parkir aman, ruang sempit, dan tidak muat
- Mode AR Kamera berbasis WebRTC
- Fallback Mode 3D Orbit
- Rotasi dan zoom kamera
- Audio peringatan
- Cloud JSON dan Offline Cache
- HUD identitas mahasiswa dan FPS real-time

## Teknologi yang Digunakan

- PlayCanvas
- JavaScript
- HTML
- CSS
- JSON
- WebRTC
- Web Audio API
- LocalStorage

## Struktur Projek

- parkirAR.js: Script utama aplikasi
- data_projek.json: Konfigurasi dimensi dan jarak aman
- File ZIP: Cadangan projek lengkap dari PlayCanvas
- README.md: Dokumentasi projek
- .gitignore: Konfigurasi pengecualian file Git

## Link Aplikasi

https://playcanv.as/p/ibL5voWF/

## Perangkat Pengujian

- Laptop dengan RAM 8 GB
- Smartphone Redmi Note 14 5G

## Cara Penggunaan

1. Buka link aplikasi.
2. Pilih skala 1:1 atau 1:10.
3. Atur panjang dan lebar garasi.
4. Perhatikan indikator kecocokan parkir.
5. Gunakan AR Kamera untuk menampilkan overlay kamera.
6. Gunakan 3D Orbit untuk kembali ke simulasi virtual.

## Catatan

Skala 1:1 merupakan ukuran dalam scene virtual.
Mode AR menggunakan overlay kamera dan bukan alat
pengukuran garasi nyata secara otomatis.

Jarak aman 30 cm merupakan parameter simulasi.

## Pengembang

Faila Syifa - 42240181
STMIK IKMI Cirebon
