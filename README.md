# Azərbaycanın elektriki: qaz asılılığı və yaşıl keçid

“Rəqəmsal transformasiya və dayanıqlı inkişaf” fənni üzrə kollokvium layihəsi (payız 2026).
Format A: açıq data ilə alət. Sahə: Enerji və iqlim.

**Sual:** Azərbaycanın elektrik enerjisi qazdan nə qədər asılıdır, bu asılılıq 2000–2026 arasında necə dəyişib,
region və qaz ixrac edən ölkələrlə müqayisədə harada dayanırıq və beynəlxalq açıq data bu keçidi düzgün göstərirmi?

## Alətin tərkibi

| Fayl | Nə edir |
|---|---|
| `index.html` | Səhifə: qrafiklər, tapıntılar, ssenari simulyatoru, “Data nəyi göstərmir”, mənbələr |
| `app.js` | Hesablamalar (nisbətlər, dəyişmələr, ssenari) və qrafiklərin çəkilməsi (D3.js) |
| `runtime.js` | Data yükləmə və yenidən çəkmə üçün kiçik köməkçi |
| `pipeline.py` | Açıq datanı yükləyir, təmizləyir, yoxlayır və `data/` qovluğunu yaradır |
| `data/*.csv` | Hazır data cədvəlləri |
| `data/data.js` | Saytın oxuduğu data (pipeline.py yaradır) |
| `vendor/` | D3.js v7.9.0 (ISC lisenziyası), sayt internetsiz də işləsin deyə |

## Datanı yeniləmək

```bash
pip install pandas
python pipeline.py
```

Skript Our World in Data-nın son versiyasını yükləyir, yoxlamalardan keçirir və `data/` qovluğunu yeniləyir.
Yoxlamalardan biri uğursuz olsa, fayllar yazılmır.

## Mənbələr

- Our World in Data, Energy dataset (Ember və Energy Institute əsasında): https://github.com/owid/energy-data
- Azərbaycan Respublikası Energetika Nazirliyinin operativ məlumatları və bəyanatları (linklər `data/*.csv` fayllarının `menbe` sütununda və saytın “Mənbələr” bölməsindədir)

## Müəlliflər

(komanda üzvlərinin adlarını bura yazın)
