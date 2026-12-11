# Kebun Musim — Panen Sebelum Hujan

[![Bounty](https://make.fun/badge/best-farming-game-20261210-0800.svg)](https://make.fun/bounty/best-farming-game-20261210-0800)
[![Rank](https://make.fun/badge/best-farming-game-20261210-0800/adeputra403/farming-game/rank.svg)](https://make.fun/bounty/best-farming-game-20261210-0800)
[![Reward](https://make.fun/badge/best-farming-game-20261210-0800/adeputra403/farming-game/reward.svg)](https://make.fun/bounty/best-farming-game-20261210-0800)

Entri untuk bounty make.fun **"Make the best farming game"** ($100, 50 tempat).

Pak Seno mewarisi kebun sayur sempit di lereng desa dan harus memanen cukup sayur
sebelum empat musim berganti untuk membayar sewa lahan musim kemarau.

## Cara main

- **Olah** petak dengan Cangkul, **tanam** benih, **siram** tiap hari, **panen**
  saat tanaman berkilau emas, lalu **jual** panen untuk koin.
- 3 tanaman: **Kangkung** (cepat, suka Hujan), **Tomat** (suka Pancaroba),
  **Cabai** (paling mahal, suka Kemarau — benihnya harus dibuka dulu di toko).
- 4 musim × 3 hari = **12 hari**. Hujan menyiram semua petak gratis; tanaman
  yang cocok dengan musimnya tumbuh 2× lebih cepat; tanaman yang tidak disiram
  di Kemarau menjadi **layu** (daun terkulai, buah tetap menempel di tangkai)
  dan tumbuh setengah — disiram, ia pulih.
- **Kandang ayam** di bawah lahan: 3 ayam bertelur 2 butir tiap pagi. Hitungan
  "Telur" di HUD adalah telur yang menunggu di sarang — sama dengan yang
  tergambar di sarang (label "N × 15 koin"). Klik kandang untuk mengambil
  telur satu per satu, lalu jual dengan tombol **J** bersama panen — telur
  15 koin per butir.
- Target: **900 koin** di akhir hari ke-12. Beli upgrade di toko: Buka Lahan
  (+3 petak), Cangkul Baja (kerja 2× lebih cepat), Benih Cabai.
- Tanaman terbaca dari bentuknya: kangkung matang rumpun daun tinggi, tomat
  matang berbuah merah bulat, cabai matang berpolong merah menggantung;
  tanaman layu daunnya kuning terkulai. Pak Seno berdiri di dalam petak yang
  sedang ia kerjakan.

## Kontrol

| Tombol | Aksi |
| --- | --- |
| WASD / panah | Gerak Pak Seno |
| 1–4 | Pilih alat (Cangkul, Tugal, Gayung, Sabit) |
| Z / X / C | Pilih benih (Kangkung, Tomat, Cabai) |
| Spasi / klik petak | Pakai alat di petak terdekat |
| J | Jual semua panen + telur |
| Klik kandang | Ambil 1 telur dari sarang |
| T | Tidur (akhiri hari) |
| P / Esc | Jeda |
| M | Suara mati/nyala |

Klik juga berfungsi: klik petak untuk berjalan ke sana dan bekerja, klik kartu
toko untuk membeli upgrade, klik pil harga hijau di kartu benih untuk membeli
benih.

## Menjalankan

```sh
node serve.ts
# buka http://localhost:8080
```

Game statis offline: `game/index.html` + modul di `game/src/`, tanpa network,
tanpa library. Suara disintesis dengan WebAudio.

## Lisensi

MIT — lihat `LICENSE`.
