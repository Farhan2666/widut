# 💜 Widut (Widiya Gendut) — Aplikasi Pendataan Barang Android

Aplikasi pendataan barang & boks di bandara dengan tampilan pastel ungu-pink yang estetik, fokus pada efisiensi input, keamanan data lokal, dan pengiriman laporan cepat ke WhatsApp.

## Fitur Utama
- **Navigasi Samping (Side Drawer) & Navigasi Bawah:**
  - **Alur Masuk:** Pencatatan barang baru lengkap dengan fitur **Tempel & Isi Otomatis dari Pesan WhatsApp**.
  - **Alur Keluar Hari Ini:** Daftar barang siap kirim & konfirmasi serah terima.
  - **Tidak Bisa Dikirim:** Daftar barang bermasalah/dilarang lengkap dengan alasan spesifik.
  - **Riwayat & Arsip (Anti-Hapus):** Sistem *soft delete* & **Jejak Audit (Audit Trail)** pada setiap perubahan status dan ekspor.
  - **Pengaturan & Backup:** Identitas operator, ekspor **CSV (Excel)**, serta **Backup/Restore JSON**.
- **Dokumentasi Foto Opsional:** Ambil langsung dari kamera atau galeri dengan kompresi otomatis; serah terima tetap bisa diselesaikan tanpa foto.
- **Penyimpanan Lokal Aman (Offline-First):** Tersimpan langsung di perangkat menggunakan **IndexedDB** dengan cadangan `localStorage`.
- **Integrasi WhatsApp:** Kirim laporan satuan maupun rekap harian langsung ke WhatsApp (`wa.me`), bagikan via Android Share, atau salin teks.

## Unduh APK
APK dibangun otomatis melalui **GitHub Actions** (`.github/workflows/build-apk.yml`).
Buka tab **Releases** atau **Actions** di repository ini untuk mengunduh `Widut-Android.apk`.
