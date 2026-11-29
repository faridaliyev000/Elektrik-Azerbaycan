# VoltAZ: Azərbaycanın elektrik xəritəsi

“Rəqəmsal transformasiya və dayanıqlı inkişaf” fənni üzrə kollokvium layihəsi (payız 2026).
Format A: açıq data ilə alət. Sahə: Enerji və iqlim.

**Sual:** Azərbaycanın elektrik enerjisi qazdan nə qədər asılıdır, bu asılılıq 2000–2026 arasında necə dəyişib,
region ölkələri ilə müqayisədə harada dayanırıq və beynəlxalq açıq data bu keçidi düzgün göstərirmi?

## Sayt nə göstərir

- **Stansiyalar xəritəsi:** 24 elektrik stansiyası (işləyən və tikilən), güc və mənbə növünə görə.
- **Region xəritəsi:** 2000–2025 üzrə qaz payı, bərpa olunan pay, günəş və külək payı, karbon izi; il seçimi və animasiya.
- **Elektrik qarışığı:** Azərbaycanda 25 ilin istehsalı mənbələrə görə.
- **Ölkə müqayisəsi**, **üç tapıntı**, **açıq data ilə rəsmi rəqəmlərin müqayisəsi**, **2030 hədəfi simulyatoru**.

## Fayllar

| Fayl | Nə edir |
|---|---|
| `index.html`, `styles.css` | Səhifə və dizayn (qaranlıq və işıqlı rejim) |
| `app.js` | Hesablamalar, xəritələr və qrafiklər (D3.js) |
| `pipeline.py` | Açıq datanı yükləyir, yoxlayır və `data/` qovluğunu yaradır |
| `tools/build_geo.js` | Xəritə sərhədlərini (`data/geo.js`) hazırlayır |
| `data/` | Hazır CSV cədvəlləri, `data.js` və `geo.js` |
| `vendor/` | D3.js v7.9.0 (ISC), Unbounded və Onest şriftləri (SIL OFL). Sayt internetsiz də işləyir |

## Datanı yeniləmək

```bash
pip install pandas
python pipeline.py
```

Xəritə sərhədlərini yenidən yaratmaq lazım olsa: `npm install world-atlas@2 topojson-client@3 i18n-iso-countries@7 && node tools/build_geo.js`

## Mənbələr

- Our World in Data, Energy dataset (Ember, Energy Institute): https://github.com/owid/energy-data
- WRI Global Power Plant Database: https://github.com/wri/global-power-plant-database
- Azərbaycan Respublikası Energetika Nazirliyi və digər rəsmi bəyanatlar (linklər `data/*.csv` fayllarında və saytın “Mənbələr” bölməsində)
- Sərhədlər: Natural Earth, world-atlas paketi vasitəsilə

Yeni stansiyaların koordinatları rayon və qəsəbə səviyyəsində təxminidir.

## Müəlliflər

(komanda üzvlərinin adlarını bura yazın)
