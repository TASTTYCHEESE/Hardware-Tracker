// Approximate gaming performance for the Benchmarks tab, the bottleneck checker, the deal
// checker and the used-price guide. Not our own tests.
//   GPU score: 1440p gaming, RTX 4090 = 100. Combined from several independent sources by
//   tools/bench/combine.py (Tom's Hardware 2026 and 2022-24 game suites, Tom's 2020-21 suite for
//   older cards, UL 3DMark Steel Nomad), each fitted to the same scale, with outliers left out.
//   Cross-checked against TechSpot / Hardware Unboxed and Notebookcheck.
//   CPU score: games at 1080p with the fastest graphics card, Ryzen 7 9800X3D = 100. Combined by
//   tools/bench/combine_cpu.py from Tom's Hardware's 2026 tests (RTX 5090, 17 games), TechSpot /
//   Hardware Unboxed (RTX 5090, 14 games) and Tom's 2020-2022 tests for older CPUs.
//   CPU score: games with a very fast GPU (CPU-limited), Ryzen 7 9800X3D = 100.

export interface BenchItem {
  name: string;
  maker: 'Nvidia' | 'AMD' | 'Intel';
  year: number;
  /** GPUs: 1440p score. CPUs: the only score. */
  score: number;
  /** GPUs: 1080p and 4K scores, RTX 4090 = 100 at that resolution */
  s1080?: number;
  s4k?: number;
  /** No test of this exact model: estimated from a close sibling (same chip, other clocks or cache) */
  est?: boolean;
  /** USD launch price */
  msrp?: number;
  vram?: number;
  cores?: number;
  threads?: number;
  /** Full list only: desktop or laptop part */
  form?: Form;
  /** Full list only: placed from laptop-vs-desktop game tests rather than from specs */
  fromTests?: boolean;
  /** Full list only: too old for any current test, no score */
  unrated?: boolean;
  socket?: string;
  arch?: string;
}

export const GPUS: BenchItem[] = [
  { name: 'GeForce RTX 5090', maker: 'Nvidia', year: 2025, score: 130, s1080: 125, s4k: 142, msrp: 1999, vram: 32 },
  { name: 'GeForce RTX 4090', maker: 'Nvidia', year: 2022, score: 100, s1080: 100, s4k: 100, msrp: 1599, vram: 24 },
  { name: 'GeForce RTX 5080', maker: 'Nvidia', year: 2025, score: 95, s1080: 98, s4k: 94, msrp: 999, vram: 16 },
  { name: 'Radeon RX 7900 XTX', maker: 'AMD', year: 2022, score: 85, s1080: 89, s4k: 81, msrp: 999, vram: 24 },
  { name: 'Radeon RX 9070 XT', maker: 'AMD', year: 2025, score: 84, s1080: 90, s4k: 79, msrp: 599, vram: 16 },
  { name: 'GeForce RTX 4080 SUPER', maker: 'Nvidia', year: 2024, score: 83, s1080: 88, s4k: 79, msrp: 999, vram: 16 },
  { name: 'GeForce RTX 5070 Ti', maker: 'Nvidia', year: 2025, score: 83, s1080: 88, s4k: 80, msrp: 749, vram: 16 },
  { name: 'GeForce RTX 4080', maker: 'Nvidia', year: 2022, score: 82, s1080: 87, s4k: 77, msrp: 1199, vram: 16 },
  { name: 'Radeon RX 7900 XT', maker: 'AMD', year: 2022, score: 76, s1080: 81, s4k: 69, msrp: 899, vram: 20 },
  { name: 'Radeon RX 9070', maker: 'AMD', year: 2025, score: 75, s1080: 81, s4k: 69, msrp: 549, vram: 16 },
  { name: 'GeForce RTX 4070 Ti SUPER', maker: 'Nvidia', year: 2024, score: 73, s1080: 79, s4k: 68, msrp: 799, vram: 16 },
  { name: 'GeForce RTX 3090 Ti', maker: 'Nvidia', year: 2022, score: 70, s1080: 75, s4k: 66, msrp: 1999, vram: 24 },
  { name: 'GeForce RTX 4070 Ti', maker: 'Nvidia', year: 2023, score: 69, s1080: 76, s4k: 62, msrp: 799, vram: 12 },
  { name: 'GeForce RTX 5070', maker: 'Nvidia', year: 2025, score: 68, s1080: 75, s4k: 63, msrp: 549, vram: 12 },
  { name: 'Radeon RX 7900 GRE', maker: 'AMD', year: 2024, score: 66, s1080: 73, s4k: 59, msrp: 549, vram: 16 },
  { name: 'GeForce RTX 4070 SUPER', maker: 'Nvidia', year: 2024, score: 64, s1080: 72, s4k: 57, msrp: 599, vram: 12 },
  { name: 'GeForce RTX 3090', maker: 'Nvidia', year: 2020, score: 64, s1080: 70, s4k: 58, msrp: 1499, vram: 24 },
  { name: 'GeForce RTX 3080 Ti', maker: 'Nvidia', year: 2021, score: 63, s1080: 68, s4k: 57, msrp: 1199, vram: 12 },
  { name: 'Radeon RX 6950 XT', maker: 'AMD', year: 2022, score: 62, s1080: 69, s4k: 55, msrp: 1099, vram: 16 },
  { name: 'Radeon RX 7800 XT', maker: 'AMD', year: 2023, score: 60, s1080: 67, s4k: 52, msrp: 499, vram: 16 },
  { name: 'Radeon RX 6900 XT', maker: 'AMD', year: 2020, score: 58, s1080: 66, s4k: 51, msrp: 999, vram: 16 },
  { name: 'GeForce RTX 3080', maker: 'Nvidia', year: 2020, score: 57, s1080: 64, s4k: 50, msrp: 699, vram: 10 },
  { name: 'Radeon RX 6800 XT', maker: 'AMD', year: 2020, score: 56, s1080: 63, s4k: 48, msrp: 649, vram: 16 },
  { name: 'GeForce RTX 4070', maker: 'Nvidia', year: 2023, score: 55, s1080: 63, s4k: 48, msrp: 599, vram: 12 },
  { name: 'GeForce RTX 5060 Ti 16 GB', maker: 'Nvidia', year: 2025, score: 51, s1080: 59, s4k: 45, msrp: 429, vram: 16 },
  { name: 'Radeon RX 7700 XT', maker: 'AMD', year: 2023, score: 51, s1080: 58, s4k: 43, msrp: 449, vram: 12 },
  { name: 'Radeon RX 9060 XT 16 GB', maker: 'AMD', year: 2025, score: 49, s1080: 57, s4k: 42, msrp: 349, vram: 16 },
  { name: 'Radeon RX 6800', maker: 'AMD', year: 2020, score: 48, s1080: 57, s4k: 40, msrp: 579, vram: 16 },
  { name: 'GeForce RTX 3070 Ti', maker: 'Nvidia', year: 2021, score: 47, s1080: 54, s4k: 39, msrp: 599, vram: 8 },
  { name: 'GeForce RTX 2080 Ti', maker: 'Nvidia', year: 2018, score: 44, s1080: 51, s4k: 36, msrp: 999, vram: 11 },
  { name: 'GeForce RTX 5060', maker: 'Nvidia', year: 2025, score: 43, s1080: 51, s4k: 29, msrp: 299, vram: 8 },
  { name: 'GeForce RTX 3070', maker: 'Nvidia', year: 2020, score: 42, s1080: 50, s4k: 33, msrp: 499, vram: 8 },
  { name: 'GeForce RTX 4060 Ti', maker: 'Nvidia', year: 2023, score: 42, s1080: 50, s4k: 31, msrp: 399, vram: 8 },
  { name: 'Radeon RX 6750 XT', maker: 'AMD', year: 2022, score: 40, s1080: 48, s4k: 33, msrp: 549, vram: 12 },
  { name: 'Radeon RX 6700 XT', maker: 'AMD', year: 2021, score: 39, s1080: 46, s4k: 32, msrp: 479, vram: 12 },
  { name: 'Arc B580', maker: 'Intel', year: 2024, score: 38, s1080: 44, s4k: 33, msrp: 249, vram: 12 },
  { name: 'GeForce RTX 3060 Ti', maker: 'Nvidia', year: 2020, score: 37, s1080: 44, s4k: 30, msrp: 399, vram: 8 },
  { name: 'GeForce RTX 2080 SUPER', maker: 'Nvidia', year: 2019, score: 36, s1080: 44, s4k: 29, msrp: 699, vram: 8 },
  { name: 'Arc A770', maker: 'Intel', year: 2022, score: 36, s1080: 42, s4k: 28, msrp: 329, vram: 16 },
  { name: 'Radeon RX 7600 XT', maker: 'AMD', year: 2024, score: 35, s1080: 45, s4k: 28, msrp: 329, vram: 16 },
  { name: 'GeForce RTX 2080', maker: 'Nvidia', year: 2018, score: 34, s1080: 41, s4k: 27, msrp: 699, vram: 8 },
  { name: 'Arc B570', maker: 'Intel', year: 2025, score: 34, s1080: 39, s4k: 25, msrp: 219, vram: 10 },
  { name: 'GeForce RTX 4060', maker: 'Nvidia', year: 2023, score: 33, s1080: 41, s4k: 23, msrp: 299, vram: 8 },
  { name: 'GeForce RTX 5050', maker: 'Nvidia', year: 2025, score: 33, s1080: 40, s4k: 22, msrp: 249, vram: 8 },
  { name: 'Radeon RX 7600', maker: 'AMD', year: 2023, score: 32, s1080: 40, s4k: 23, msrp: 269, vram: 8 },
  { name: 'GeForce RTX 2070 SUPER', maker: 'Nvidia', year: 2019, score: 32, s1080: 39, s4k: 24, msrp: 499, vram: 8 },
  { name: 'Arc A750', maker: 'Intel', year: 2022, score: 31, s1080: 38, s4k: 24, msrp: 289, vram: 8 },
  { name: 'Radeon VII', maker: 'AMD', year: 2019, score: 30, s1080: 36, s4k: 22, msrp: 699, vram: 16 },
  { name: 'Radeon RX 5700 XT', maker: 'AMD', year: 2019, score: 29, s1080: 36, s4k: 22, msrp: 399, vram: 8 },
  { name: 'GeForce RTX 3060', maker: 'Nvidia', year: 2021, score: 29, s1080: 35, s4k: 21, msrp: 329, vram: 12 },
  { name: 'GeForce GTX 1080 Ti', maker: 'Nvidia', year: 2017, score: 28, s1080: 35, s4k: 21, msrp: 699, vram: 11 },
  { name: 'Radeon RX 6650 XT', maker: 'AMD', year: 2022, score: 28, s1080: 37, s4k: 22, msrp: 399, vram: 8 },
  { name: 'Radeon RX 6600 XT', maker: 'AMD', year: 2021, score: 28, s1080: 36, s4k: 20, msrp: 379, vram: 8 },
  { name: 'GeForce RTX 2070', maker: 'Nvidia', year: 2018, score: 28, s1080: 34, s4k: 21, msrp: 499, vram: 8 },
  { name: 'GeForce RTX 2060 SUPER', maker: 'Nvidia', year: 2019, score: 26, s1080: 30, s4k: 19, msrp: 399, vram: 8 },
  { name: 'Radeon RX 5700', maker: 'AMD', year: 2019, score: 25, s1080: 32, s4k: 18, msrp: 349, vram: 8 },
  { name: 'Radeon RX 6600', maker: 'AMD', year: 2021, score: 23, s1080: 30, s4k: 17, msrp: 329, vram: 8 },
  { name: 'Radeon RX 5600 XT', maker: 'AMD', year: 2020, score: 22, s1080: 26, s4k: 16, msrp: 279, vram: 6 },
  { name: 'Radeon RX Vega 64', maker: 'AMD', year: 2017, score: 22, s1080: 26, s4k: 16, msrp: 499, vram: 8 },
  { name: 'GeForce GTX 1080', maker: 'Nvidia', year: 2016, score: 20, s1080: 24, s4k: 14, msrp: 599, vram: 8 },
  { name: 'GeForce RTX 2060', maker: 'Nvidia', year: 2019, score: 20, s1080: 25, s4k: 14, msrp: 349, vram: 6 },
  { name: 'GeForce RTX 3050', maker: 'Nvidia', year: 2022, score: 20, s1080: 24, s4k: 14, msrp: 249, vram: 8 },
  { name: 'GeForce GTX 1070 Ti', maker: 'Nvidia', year: 2017, score: 18, s1080: 22, s4k: 13, msrp: 449, vram: 8 },
  { name: 'Radeon RX Vega 56', maker: 'AMD', year: 2017, score: 18, s1080: 22, s4k: 12, msrp: 399, vram: 8 },
  { name: 'GeForce GTX 1070', maker: 'Nvidia', year: 2016, score: 16, s1080: 20, s4k: 11, msrp: 379, vram: 8 },
  { name: 'GeForce GTX 1660 Ti', maker: 'Nvidia', year: 2019, score: 16, s1080: 20, s4k: 11, msrp: 279, vram: 6 },
  { name: 'GeForce GTX 1660 SUPER', maker: 'Nvidia', year: 2019, score: 16, s1080: 20, s4k: 12, msrp: 229, vram: 6 },
  { name: 'GeForce GTX 1660', maker: 'Nvidia', year: 2019, score: 15, s1080: 18, s4k: 10, msrp: 219, vram: 6 },
  { name: 'Radeon RX 590', maker: 'AMD', year: 2018, score: 14, s1080: 17, s4k: 9, msrp: 279, vram: 8 },
  { name: 'GeForce GTX 980 Ti', maker: 'Nvidia', year: 2015, score: 13, s1080: 16, s4k: 9, msrp: 649, vram: 6 },
  { name: 'Radeon RX 5500 XT', maker: 'AMD', year: 2019, score: 13, s1080: 17, s4k: 9, msrp: 199, vram: 8 },
  { name: 'Radeon RX 580', maker: 'AMD', year: 2017, score: 12, s1080: 16, s4k: 8, msrp: 229, vram: 8 },
  { name: 'Radeon R9 Fury X', maker: 'AMD', year: 2015, score: 12, s1080: 15, s4k: 8, msrp: 649, vram: 4 },
  { name: 'GeForce GTX 1060 6 GB', maker: 'Nvidia', year: 2016, score: 11, s1080: 14, s4k: 7, msrp: 249, vram: 6 },
  { name: 'Radeon RX 5500 XT 4 GB', maker: 'AMD', year: 2019, score: 11, s1080: 14, s4k: 7, msrp: 169, vram: 4 },
  { name: 'GeForce GTX 1650 SUPER', maker: 'Nvidia', year: 2019, score: 10, s1080: 15, s4k: 7, msrp: 159, vram: 4 },
  { name: 'Radeon R9 390', maker: 'AMD', year: 2015, score: 10, s1080: 13, s4k: 6, msrp: 329, vram: 8 },
  { name: 'Radeon RX 6500 XT', maker: 'AMD', year: 2022, score: 9, s1080: 14, s4k: 6, msrp: 199, vram: 4 },
  { name: 'GeForce GTX 980', maker: 'Nvidia', year: 2014, score: 9, s1080: 13, s4k: 6, msrp: 549, vram: 4 },
  { name: 'GeForce GTX 1650 GDDR6', maker: 'Nvidia', year: 2020, score: 9, s1080: 12, s4k: 6, msrp: 149, vram: 4 },
  { name: 'GeForce GTX 970', maker: 'Nvidia', year: 2014, score: 8, s1080: 11, s4k: 6, msrp: 329, vram: 4 },
  { name: 'GeForce GTX 1650', maker: 'Nvidia', year: 2019, score: 8, s1080: 11, s4k: 6, msrp: 149, vram: 4 },
  { name: 'GeForce GTX 1050 Ti', maker: 'Nvidia', year: 2016, score: 6, s1080: 8, s4k: 4, msrp: 139, vram: 4 },
  { name: 'GeForce GTX 1630', maker: 'Nvidia', year: 2022, score: 5, s1080: 7, s4k: 4, vram: 4 },
  { name: 'Radeon RX 560', maker: 'AMD', year: 2017, score: 5, s1080: 6, s4k: 3, msrp: 99, vram: 4 },
];

export const CPUS: BenchItem[] = [
  { name: 'Ryzen 7 9850X3D', maker: 'AMD', year: 2026, score: 104, msrp: 499, cores: 8, threads: 16 },
  { name: 'Ryzen 7 9800X3D', maker: 'AMD', year: 2024, score: 100, msrp: 479, cores: 8, threads: 16 },
  { name: 'Ryzen 9 9950X3D', maker: 'AMD', year: 2025, score: 99, msrp: 699, cores: 16, threads: 32 },
  { name: 'Ryzen 9 9900X3D', maker: 'AMD', year: 2025, score: 90, msrp: 599, cores: 12, threads: 24 },
  { name: 'Ryzen 7 7800X3D', maker: 'AMD', year: 2023, score: 90, msrp: 449, cores: 8, threads: 16 },
  { name: 'Ryzen 9 7950X3D', maker: 'AMD', year: 2023, score: 87, msrp: 699, cores: 16, threads: 32 },
  { name: 'Ryzen 5 7600X3D', maker: 'AMD', year: 2024, score: 84, msrp: 299, cores: 6, threads: 12 },
  { name: 'Core i9-14900K', maker: 'Intel', year: 2023, score: 81, msrp: 589, cores: 24, threads: 32 },
  { name: 'Ryzen 9 9950X', maker: 'AMD', year: 2024, score: 80, msrp: 649, cores: 16, threads: 32 },
  { name: 'Core i9-13900K', maker: 'Intel', year: 2022, score: 80, msrp: 589, cores: 24, threads: 32 },
  { name: 'Core Ultra 7 270K Plus', maker: 'Intel', year: 2026, score: 80, msrp: 299, cores: 24, threads: 24 },
  { name: 'Core i7-14700K', maker: 'Intel', year: 2023, score: 79, msrp: 409, cores: 20, threads: 28 },
  { name: 'Core i7-13700K', maker: 'Intel', year: 2022, score: 79, msrp: 409, cores: 16, threads: 24 },
  { name: 'Ryzen 7 9700X', maker: 'AMD', year: 2024, score: 78, msrp: 359, cores: 8, threads: 16 },
  { name: 'Ryzen 9 9900X', maker: 'AMD', year: 2024, score: 77, msrp: 499, cores: 12, threads: 24 },
  { name: 'Core i5-14600K', maker: 'Intel', year: 2023, score: 76, msrp: 319, cores: 14, threads: 20 },
  { name: 'Core Ultra 5 250K Plus', maker: 'Intel', year: 2026, score: 76, msrp: 199, cores: 18, threads: 18 },
  { name: 'Ryzen 5 9600X', maker: 'AMD', year: 2024, score: 75, msrp: 279, cores: 6, threads: 12 },
  { name: 'Ryzen 7 5800X3D', maker: 'AMD', year: 2022, score: 75, msrp: 449, cores: 8, threads: 16 },
  { name: 'Core Ultra 9 285K', maker: 'Intel', year: 2024, score: 74, msrp: 589, cores: 24, threads: 24 },
  { name: 'Core i5-13600K', maker: 'Intel', year: 2022, score: 74, msrp: 319, cores: 14, threads: 20 },
  { name: 'Core Ultra 7 265K', maker: 'Intel', year: 2024, score: 73, msrp: 394, cores: 20, threads: 20 },
  { name: 'Ryzen 9 7950X', maker: 'AMD', year: 2022, score: 73, msrp: 699, cores: 16, threads: 32 },
  { name: 'Ryzen 7 7700X', maker: 'AMD', year: 2022, score: 73, msrp: 399, cores: 8, threads: 16 },
  { name: 'Ryzen 7 5700X3D', maker: 'AMD', year: 2024, score: 73, est: true, msrp: 249, cores: 8, threads: 16 },
  { name: 'Ryzen 5 7600X', maker: 'AMD', year: 2022, score: 70, msrp: 299, cores: 6, threads: 12 },
  { name: 'Core Ultra 5 245K', maker: 'Intel', year: 2024, score: 70, msrp: 309, cores: 14, threads: 14 },
  { name: 'Core i7-12700K', maker: 'Intel', year: 2021, score: 67, msrp: 409, cores: 12, threads: 20 },
  { name: 'Ryzen 5 7600', maker: 'AMD', year: 2023, score: 66, msrp: 229, cores: 6, threads: 12 },
  { name: 'Core i9-12900K', maker: 'Intel', year: 2021, score: 66, msrp: 589, cores: 16, threads: 24 },
  { name: 'Core Ultra 5 225', maker: 'Intel', year: 2025, score: 65, cores: 10, threads: 10 },
  { name: 'Core i5-12600K', maker: 'Intel', year: 2021, score: 62, msrp: 289, cores: 10, threads: 16 },
  { name: 'Core i9-11900K', maker: 'Intel', year: 2021, score: 61, msrp: 539, cores: 8, threads: 16 },
  { name: 'Core i5-14400F', maker: 'Intel', year: 2024, score: 60, msrp: 196, cores: 10, threads: 16 },
  { name: 'Ryzen 9 5950X', maker: 'AMD', year: 2020, score: 60, msrp: 799, cores: 16, threads: 32 },
  { name: 'Ryzen 9 5900X', maker: 'AMD', year: 2020, score: 60, msrp: 549, cores: 12, threads: 24 },
  { name: 'Ryzen 7 5800X', maker: 'AMD', year: 2020, score: 58, msrp: 449, cores: 8, threads: 16 },
  { name: 'Core i5-13400F', maker: 'Intel', year: 2023, score: 57, est: true, msrp: 196, cores: 10, threads: 16 },
  { name: 'Ryzen 7 5700X', maker: 'AMD', year: 2022, score: 57, msrp: 299, cores: 8, threads: 16 },
  { name: 'Ryzen 5 5600X', maker: 'AMD', year: 2020, score: 57, msrp: 299, cores: 6, threads: 12 },
  { name: 'Ryzen 5 5600', maker: 'AMD', year: 2022, score: 56, est: true, msrp: 199, cores: 6, threads: 12 },
  { name: 'Core i5-11600K', maker: 'Intel', year: 2021, score: 56, msrp: 262, cores: 6, threads: 12 },
  { name: 'Core i9-10900K', maker: 'Intel', year: 2020, score: 56, msrp: 488, cores: 10, threads: 20 },
  { name: 'Core i5-12400F', maker: 'Intel', year: 2022, score: 55, msrp: 167, cores: 6, threads: 12 },
  { name: 'Core i7-10700K', maker: 'Intel', year: 2020, score: 54, msrp: 374, cores: 8, threads: 16 },
  { name: 'Core i5-11400F', maker: 'Intel', year: 2021, score: 54, msrp: 157, cores: 6, threads: 12 },
  { name: 'Core i5-10600K', maker: 'Intel', year: 2020, score: 50, msrp: 262, cores: 6, threads: 12 },
  { name: 'Core i9-9900K', maker: 'Intel', year: 2018, score: 49, msrp: 488, cores: 8, threads: 16 },
  { name: 'Core i7-9700K', maker: 'Intel', year: 2018, score: 49, msrp: 374, cores: 8, threads: 8 },
  { name: 'Ryzen 5 5500', maker: 'AMD', year: 2022, score: 48, est: true, msrp: 159, cores: 6, threads: 12 },
  { name: 'Ryzen 7 3700X', maker: 'AMD', year: 2019, score: 47, msrp: 329, cores: 8, threads: 16 },
  { name: 'Core i5-10400F', maker: 'Intel', year: 2020, score: 46, est: true, msrp: 155, cores: 6, threads: 12 },
  { name: 'Ryzen 5 3600', maker: 'AMD', year: 2019, score: 46, msrp: 199, cores: 6, threads: 12 },
  { name: 'Core i7-8700K', maker: 'Intel', year: 2017, score: 45, msrp: 359, cores: 6, threads: 12 },
  { name: 'Core i5-9400F', maker: 'Intel', year: 2019, score: 43, msrp: 182, cores: 6, threads: 6 },
  { name: 'Core i3-10100', maker: 'Intel', year: 2020, score: 41, msrp: 122, cores: 4, threads: 8 },
  { name: 'Ryzen 5 2600X', maker: 'AMD', year: 2018, score: 38, msrp: 229, cores: 6, threads: 12 },
  { name: 'Core i7-7700K', maker: 'Intel', year: 2017, score: 37, est: true, msrp: 339, cores: 4, threads: 8 },
  { name: 'Ryzen 5 2600', maker: 'AMD', year: 2018, score: 36, est: true, msrp: 199, cores: 6, threads: 12 },
  { name: 'Ryzen 7 1800X', maker: 'AMD', year: 2017, score: 36, msrp: 499, cores: 8, threads: 16 },
  { name: 'Ryzen 5 1600X', maker: 'AMD', year: 2017, score: 33, msrp: 249, cores: 6, threads: 12 },
  { name: 'Ryzen 5 1600', maker: 'AMD', year: 2017, score: 32, est: true, msrp: 219, cores: 6, threads: 12 },
];

export const BENCH_NOTE =
  'Approximate gaming performance, not our own tests. GPU scores: RTX 4090 = 100 at each resolution, the average of several independent sources (Tom\'s Hardware game tests from 2020 to 2026 and UL 3DMark Steel Nomad), each put on the same scale, with results that disagree with the rest left out, and checked against TechSpot and Notebookcheck. Cards within about 3 points of each other perform the same in practice. CPU scores: games at 1080p with an RTX 5090, Ryzen 7 9800X3D = 100, the average of Tom\'s Hardware (2026 and older tests) and TechSpot / Hardware Unboxed. Real results depend on the game, settings and the rest of the PC.';

/** How the GPU fps are measured: Tom's Hardware's 2026 test suite (the main source). */
export const GPU_TEST = {
  games: ['Alan Wake II', 'Apex Legends', 'Arc Raiders', 'Black Myth: Wukong', 'Clair Obscur: Expedition 33', 'Counter-Strike 2', 'Cyberpunk 2077', 'Fortnite', 'Marvel Rivals', "Marvel's Spider-Man 2", 'Stalker 2'],
  pc: 'AMD Ryzen 7 9800X3D, 32 GB DDR5-6000 CL30, Asus TUF Gaming X670E-Plus',
  settings: 'a mix of High and Ultra presets depending on the game, native resolution, no upscaling or frame generation',
};

/** How the CPU scores are measured (main source: Tom's Hardware's 2026 CPU tests). */
export const CPU_TEST = {
  games: ['A Plague Tale: Requiem', "Baldur's Gate 3", 'Counter-Strike 2', 'Cyberpunk 2077', 'Doom: The Dark Ages', 'F1 24', 'Far Cry 6', 'Final Fantasy XIV', 'Hitman 3', 'Hogwarts Legacy', "Marvel's Spider-Man 2", 'Microsoft Flight Simulator 2024', 'Minecraft RTX', 'Monster Hunter Wilds', 'Oblivion Remastered', 'Starfield', 'The Last of Us Part One'],
  pc: 'GeForce RTX 5090, 32 GB DDR5 (DDR5-6000 on AMD, DDR5-7200 on Intel)',
  settings: '1080p, a mix of High and Ultra presets, so the processor is the limit, not the graphics card',
};

export type Kind = 'gpu' | 'cpu';
export type Form = 'desktop' | 'laptop';
export const benchList = (k: Kind) => (k === 'gpu' ? GPUS : CPUS);
const norm = (s: string) => s.toLowerCase().replace(/^(nvidia |amd |intel )/, '').replace(/^(geforce |radeon )/, '').replace(/[^a-z0-9]+/g, '');
export const findBench = (k: Kind, name: string) => benchList(k).find((b) => norm(b.name) === norm(name));

// ---- Bottleneck -------------------------------------------------------------
export type Res = '1080p' | '1440p' | '4K';
/** Average fps of an RTX 4090 in the test games above (geometric mean of the 11 games, Tom's Hardware 2026). */
export const GPU_FPS_4090: Record<Res, number> = { '1080p': 183.6, '1440p': 143.4, '4K': 89.1 };
/** A graphics card's score at a resolution (RTX 4090 = 100). */
export const gpuScore = (b: BenchItem, res: Res) => (res === '1080p' ? b.s1080 : res === '4K' ? b.s4k : undefined) ?? b.score;
/** Average fps in the test games at a resolution. */
export const gpuAvgFps = (b: BenchItem, res: Res) => (gpuScore(b, res) / 100) * GPU_FPS_4090[res];
/** Average fps a Ryzen 7 9800X3D can feed in the same games, at any resolution. */
// In the GPU test games at 1080p the RTX 5090 reaches 204 fps with this CPU and is partly held back by it.
const CPU_FPS_TOP = 215;
/** Average fps a processor reaches with the RTX 5090 in the graphics card test games at a resolution:
 *  what it can feed (its score × the 9800X3D's 215 fps), but never more than the RTX 5090 itself can draw
 *  there. At 1440p and 4K the RTX 5090 becomes the limit for the fastest chips. An estimate, since the
 *  processor tests give scores, not frame rates. */
export function cpuAvgFps(cpu: BenchItem, res: Res): number {
  const card = GPUS.find((g) => g.name === 'GeForce RTX 5090');
  const feed = (cpu.score / 100) * CPU_FPS_TOP;
  return card ? Math.min(feed, gpuAvgFps(card, res)) : feed;
}

export interface Bottleneck {
  gpuFps: number;
  cpuFps: number;
  fps: number;
  limit: 'cpu' | 'gpu' | 'balanced';
  /** how much performance the slower part costs, 0-100 */
  loss: number;
  text: string;
}

export function bottleneck(cpu: BenchItem, gpu: BenchItem, res: Res): Bottleneck {
  const gpuFps = Math.round(gpuAvgFps(gpu, res));
  const cpuFps = Math.round((cpu.score / 100) * CPU_FPS_TOP);
  const fps = Math.min(gpuFps, cpuFps);
  const ratio = cpuFps / gpuFps;
  if (ratio < 0.9) {
    const loss = Math.round((1 - ratio) * 100);
    return {
      gpuFps, cpuFps, fps, limit: 'cpu', loss,
      text: `The CPU holds the graphics card back at ${res}: the ${gpu.name} could do about ${gpuFps} fps, but the ${cpu.name} can only prepare about ${cpuFps}. ${loss >= 25 ? 'A faster CPU would help a lot' : 'A faster CPU would help a little'}, or play at a higher resolution or settings.`,
    };
  }
  if (ratio > 1.6) {
    return {
      gpuFps, cpuFps, fps, limit: 'gpu', loss: 0,
      text: `The graphics card sets the limit at ${res} (about ${gpuFps} fps), which is normal. The CPU has plenty left over: a faster graphics card would still run at full speed with it.`,
    };
  }
  return {
    gpuFps, cpuFps, fps, limit: 'balanced', loss: 0,
    text: `A well-balanced pair at ${res}: both parts are used well, at about ${fps} fps on average.`,
  };
}

// ---- Value: price per performance ------------------------------------------------
/** USD per performance point of current new parts, from the latest recorded prices (or launch prices). */
export function marketRate(k: Kind, priceOf: (b: BenchItem) => number | undefined): number {
  const now = new Date().getFullYear();
  const rates = benchList(k)
    .filter((b) => b.year >= now - 2)
    .map((b) => {
      const p = priceOf(b) ?? b.msrp;
      return p ? p / b.score : undefined;
    })
    .filter((x): x is number => !!x)
    .sort((a, b) => a - b);
  if (!rates.length) return k === 'gpu' ? 9 : 4;
  // the better-value half of the market: what a smart buyer pays per point today
  return rates[Math.floor(rates.length / 3)];
}

/** Fair second-hand price range in USD: what the same performance costs new, minus the used discount.
 *  `newPrice` is what the part itself costs new today, if it is still sold. */
export function usedRange(b: BenchItem, rate: number, newPrice?: number): { low: number; high: number; mid: number; note: string } {
  const age = Math.max(0, new Date().getFullYear() - b.year);
  // Used parts sell for less: no warranty, wear, older features (and for GPUs, less VRAM and no newest upscaling).
  let factor = 0.72 - Math.max(0, age - 3) * 0.04;
  if (b.vram !== undefined && b.vram < 8) factor -= 0.08;
  factor = Math.max(0.4, factor);
  let mid = b.score * rate * factor;
  // Parts still on sale (flagships especially) hold their value close to the new price.
  const ref = age <= 2 ? newPrice ?? b.msrp : undefined;
  if (ref) mid = Math.max(mid, ref * 0.75);
  if (b.msrp) mid = Math.min(mid, Math.max(b.msrp, newPrice ?? 0) * 0.85);
  const notes: string[] = [];
  if (age >= 5) notes.push(`${age} years old`);
  if (b.vram !== undefined && b.vram < 8) notes.push(`only ${b.vram} GB of video memory`);
  return { low: Math.round(mid * 0.85), high: Math.round(mid * 1.15), mid: Math.round(mid), note: notes.join(', ') };
}

// ---- Full list (every desktop and laptop chip) -----------------------------------
// catalog/benchmarks.json, rebuilt with the hardware catalog twice a week by tools/bench/build_list.py:
// every AM4/AM5 and LGA 1151-1851 desktop processor, Ryzen and Core laptop processors from 2015 on,
// and GeForce GT/GTX/RTX, Radeon HD/R/RX and Arc graphics cards (desktop and laptop) from 2008 on.
// Comes from the network, so every field is checked before use.

const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : undefined);
const str = (v: unknown, max = 80) => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : undefined);

function parseRow(x: unknown, kind: Kind): BenchItem | undefined {
  if (!x || typeof x !== 'object') return undefined;
  const o = x as Record<string, unknown>;
  const name = str(o.name);
  const maker = o.maker === 'Nvidia' || o.maker === 'AMD' || o.maker === 'Intel' ? o.maker : undefined;
  if (!name || !maker) return undefined;
  const score = num(o.score, 0, 1000);
  const tested = o.tested === true;
  return {
    name,
    maker,
    year: num(o.year, 1990, 2100) ?? 0,
    score: score ?? 0,
    unrated: score === undefined,
    s1080: kind === 'gpu' ? num(o.s1080, 0, 1000) : undefined,
    s4k: kind === 'gpu' ? num(o.s4k, 0, 1000) : undefined,
    est: score !== undefined && !tested,
    fromTests: o.from_tests === true,
    msrp: num(o.msrp, 1, 100000),
    vram: num(o.vram, 0, 1024),
    cores: num(o.cores, 1, 1024),
    threads: num(o.threads, 1, 2048),
    form: o.form === 'laptop' ? 'laptop' : 'desktop',
    socket: str(o.socket, 20),
    arch: str(o.arch, 40),
  };
}

export interface FullBench {
  gpus: BenchItem[];
  cpus: BenchItem[];
  /** false: the built-in desktop lists, because the full list couldn't be loaded */
  full: boolean;
}

export function parseFullBench(raw: unknown): FullBench | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.gpus) || !Array.isArray(o.cpus)) return undefined;
  const gpus = o.gpus.slice(0, 5000).map((x) => parseRow(x, 'gpu')).filter((x): x is BenchItem => !!x);
  const cpus = o.cpus.slice(0, 5000).map((x) => parseRow(x, 'cpu')).filter((x): x is BenchItem => !!x);
  if (gpus.length < 20 || cpus.length < 20) return undefined;
  return { gpus, cpus, full: true };
}

export const BUILTIN_BENCH: FullBench = {
  gpus: GPUS.map((b) => ({ ...b, form: 'desktop' as Form })),
  cpus: CPUS.map((b) => ({ ...b, form: 'desktop' as Form })),
  full: false,
};
