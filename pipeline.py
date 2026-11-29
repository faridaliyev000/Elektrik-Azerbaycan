"""
Kollokvium layihəsi — Format A, Sahə 4 (Enerji və iqlim)
Data pipeline: açıq datanı yükləyir, təmizləyir, yoxlayır və sayt üçün data/ qovluğunu yaradır
(data/*.csv və data/data.js). İşlətmək: pip install pandas && python pipeline.py

Mənbələr:
  1) Our World in Data, Energy dataset (Ember + Energy Institute əsasında)
     https://github.com/owid/energy-data
  2) Azərbaycan Energetika Nazirliyinin operativ məlumatları (press-relizlər, URL-lər CSV-də)
"""
import io, re, sys, json, urllib.request
import pandas as pd

OWID_URL = "https://raw.githubusercontent.com/owid/energy-data/master/owid-energy-data.csv"

COUNTRIES = {  # OWID adı -> Azərbaycanca ad
    "Azerbaijan": "Azərbaycan", "Georgia": "Gürcüstan", "Turkey": "Türkiyə",
    "Kazakhstan": "Qazaxıstan", "Uzbekistan": "Özbəkistan", "Iran": "İran",
    "United Arab Emirates": "BƏƏ", "World": "Dünya",
}
YEARS = (2000, 2025)

def load_owid():
    raw = urllib.request.urlopen(OWID_URL, timeout=60).read()
    return pd.read_csv(io.BytesIO(raw))

def build_owid(df):
    d = df[df.country.isin(COUNTRIES) & df.year.between(*YEARS)].copy()
    out = pd.DataFrame({
        "olke": d.country.map(COUNTRIES),
        "il": d.year.astype(int),
        "qaz_payi": d.gas_share_elec,
        "neft_payi": d.oil_share_elec,
        "berpa_payi": d.renewables_share_elec,
        "gunes_kulek_payi": d.solar_share_elec.fillna(0) + d.wind_share_elec.fillna(0),
        "su_payi": d.hydro_share_elec,
        "nuve_payi": d.nuclear_share_elec,
        "karbon_intensivliyi": d.carbon_intensity_elec,
        "istehsal_twh": d.electricity_generation,
        "gunes_twh": d.solar_electricity,
        "kulek_twh": d.wind_electricity,
        "su_twh": d.hydro_electricity,
    })
    # Əsas göstəricisi olmayan sətirləri at (məs. BƏƏ 2025)
    out = out.dropna(subset=["qaz_payi", "karbon_intensivliyi"])
    num = out.columns.drop(["olke", "il"])
    out[num] = out[num].round(2)
    return out.sort_values(["olke", "il"]).reset_index(drop=True)

# Energetika Nazirliyinin rəsmi rəqəmləri (GWh = mln kWh)
OFFICIAL = [
    # dovr, umumi, istilik, su, kulek, gunes, tullanti, mənbə
    ("2025 (tam il)", 28657.5, 24823.4, 2842.5, 169.7, 599.8, 222.1,
     "https://en.apa.az/energy-and-industry/azerbaijan-increases-electricity-production-488894"),
    ("2026 (yanvar–sentyabr)", 21190.9, 16960.0, 2767.1, 768.7, 501.5, 193.6,
     "https://www.trend.az/azerbaijan/business/4234735.html"),
]

def build_official():
    o = pd.DataFrame(OFFICIAL, columns=["dovr","umumi_gwh","istilik_gwh","su_gwh",
                                        "kulek_gwh","gunes_gwh","tullanti_gwh","menbe"])
    o["berpa_payi"] = ((o.su_gwh + o.kulek_gwh + o.gunes_gwh + o.tullanti_gwh) / o.umumi_gwh * 100).round(1)
    o["istilik_payi"] = (o.istilik_gwh / o.umumi_gwh * 100).round(1)
    return o

def build_gap(owid):
    az = owid[owid.olke == "Azərbaycan"].set_index("il")
    g = lambda y, c: round(float(az.loc[y, c]) * 1000, 1)  # TWh -> GWh
    rows = [
        ("2024", "Günəş + külək", g(2024,"gunes_twh") + g(2024,"kulek_twh"), 607.2,
         "Rəsmi: 2025-in 769,5 mln kWh-ı minus 162,3 mln kWh artım",
         "https://www.xalqqazeti.az/en/last-news/251366-azerbaijan-sees-nearly-percent-increase"),
        ("2025", "Günəş", g(2025,"gunes_twh"), 599.8, "Energetika Nazirliyi, 2025 illik",
         "https://en.apa.az/energy-and-industry/azerbaijan-increases-electricity-production-488894"),
        ("2025", "Külək", g(2025,"kulek_twh"), 169.7, "Energetika Nazirliyi, 2025 illik",
         "https://en.apa.az/energy-and-industry/azerbaijan-increases-electricity-production-488894"),
        ("2025", "Su (HES)", g(2025,"su_twh"), 2842.5, "Energetika Nazirliyi, 2025 illik",
         "https://en.apa.az/energy-and-industry/azerbaijan-increases-electricity-production-488894"),
    ]
    return pd.DataFrame(rows, columns=["il","menbe_novu","owid_gwh","resmi_gwh","qeyd","menbe"])

CAPACITY = [
    ("2023-11", 8320.8, 6632.9, 1687.8, 20.3, "https://minenergy.gov.az/en/alternativ-ve-berpa-olunan-enerji/azerbaycanda-berpa-olunan-enerji-menbelerinden-istifade"),
    ("2025-10", 9732.5, 7903.0, 1829.6, 18.8, "https://www.trend.az/business/green-economy/4106156.html"),
    ("2026-10", None, None, 2170.0, 21.5, "https://www.trend.az/azerbaijan/business/4234735.html"),
]

def build_capacity():
    return pd.DataFrame(CAPACITY, columns=["tarix","umumi_mw","istilik_mw","berpa_mw","berpa_payi","menbe"])

FACTS = [
    # acar, deyer, vahid, izah, mənbə
    ("qaradag_2024", 490.4, "mln kWh", "Qaradağ GES-in 2024-cü il istehsalı (Masdar, müstəqil istehsalçı)",
     "https://www.trend.az/azerbaijan/4239140.html"),
    ("azerenerji_gunes_2025", 61.1, "mln kWh", "Azərenerjinin öz günəş stansiyalarının 2025 istehsalı",
     "https://minenergy.gov.az/en/xeberler-arxivi/00714"),
    ("azad_eraziler_hes", 307.0, "MW", "Azad edilmiş ərazilərdə işləyən 38 SES-in gücü",
     "https://minenergy.gov.az/en/alternativ-ve-berpa-olunan-enerji/azerbaycanda-berpa-olunan-enerji-menbelerinden-istifade"),
    ("plan_2027", 1500.0, "MW", "2027-nin sonuna qədər planlaşdırılan bərpa olunan güc layihələri",
     "https://www.trend.az/azerbaijan/business/4234735.html"),
    ("hedef_2030", 30.0, "%", "2030 hədəfi: quraşdırılmış gücdə bərpa olunan mənbələrin payı",
     "https://minenergy.gov.az/en/alternativ-ve-berpa-olunan-enerji/azerbaycanda-berpa-olunan-enerji-menbelerinden-istifade"),
]

def build_facts():
    return pd.DataFrame(FACTS, columns=["acar","deyer","vahid","izah","menbe"])


GPPD_URL = "https://raw.githubusercontent.com/wri/global-power-plant-database/master/output_database/global_power_plant_database.csv"
GPPD_AD = {  # GPPD adı -> (azərbaycanca ad, növ)
    "Azerbaijan TPP": ("Azərbaycan İES", "istilik"), "Janub": ("Cənub ES", "istilik"), "Shimal": ("Şimal ES", "istilik"),
    "Sumqayit": ("Sumqayıt ES", "istilik"), "Sangachal ES": ("Səngəçal ES", "istilik"), "Baku ES": ("Bakı ES", "istilik"),
    "Baku TEC": ("Bakı İEM", "istilik"), "Astara ES": ("Astara ES", "istilik"), "Khachmaz ES": ("Xaçmaz ES", "istilik"),
    "Mingechevir": ("Mingəçevir SES", "su"), "Shamkir": ("Şəmkir SES", "su"), "Yenikend": ("Yenikənd SES", "su"),
    "Varvara": ("Varvara SES", "su"), "Gusar": ("Qusar SES", "su"),
}
GPPD_SRC = "https://github.com/wri/global-power-plant-database"
# GPPD-də olmayan və ya yenilənmiş stansiyalar (koordinatlar təxminidir: rayon/qəsəbə səviyyəsində)
YENI = [
    # ad, növ, MW, status, il, lat, lon, mənbə, qeyd
    ("8 Noyabr ES", "istilik", 1880, "isleyir", 2025, 40.772, 47.006, "https://interfax.com/newsroom/top-stories/112241/", "Azərbaycan İES-in ərazisində; xəritədə azca sürüşdürülüb"),
    ("Qaradağ GES", "gunes", 230, "isleyir", 2023, 40.00, 49.33, "https://report.az/en/energy/cis-s-largest-solar-power-plant-in-azerbaijan-close-to-record-output", "Ələtdən 9 km şimal-qərbdə"),
    ("Xızı–Abşeron KES", "kulek", 240, "isleyir", 2026, 40.72, 49.40, "https://acwapower.com/en/what-we-do/projects/azerbaijan-wind-ipp/", "37 turbin, Xızı və Abşeron rayonları"),
    ("Qobustan GES", "gunes", 100, "isleyir", 2026, 40.53, 48.93, "https://www.trend.az/azerbaijan/4237014.html", "Qobustan rayonu"),
    ("Azad edilmiş ərazilərdə SES-lər", "su", 307, "isleyir", None, 39.85, 46.45, "https://minenergy.gov.az/en/alternativ-ve-berpa-olunan-enerji/azerbaycanda-berpa-olunan-enerji-menbelerinden-istifade", "38 kiçik SES-in cəmi, bölgənin mərkəzində göstərilib"),
    ("Balaxanı tullantı yandırma zavodu", "tullanti", 37, "isleyir", None, 40.465, 49.925, "https://minenergy.gov.az/en/alternativ-ve-berpa-olunan-enerji/azerbaycanda-berpa-olunan-enerji-menbelerinden-istifade", "Bərk məişət tullantıları"),
    ("Biləsuvar GES", "gunes", 445, "tikilir", 2026, 39.46, 48.55, "https://www.trend.az/azerbaijan/4237014.html", "Plan: 2026-nın sonu"),
    ("Neftçala GES", "gunes", 315, "tikilir", 2027, 39.42, 49.25, "https://www.trend.az/azerbaijan/4237014.html", "Bankə qəsəbəsi; plan: 2027"),
    ("Şəfəq GES", "gunes", 240, "tikilir", 2027, 39.39, 47.03, "https://minenergy.gov.az/en/alternativ-ve-berpa-olunan-enerji/azerbaycanda-berpa-olunan-enerji-menbelerinden-istifade", "Cəbrayıl rayonu, bp ilə; plan: 2027"),
    ("Şəms və Üfüq GES-ləri", "gunes", 50, "tikilir", 2027, 39.44, 46.92, "https://www.trend.az/azerbaijan/4237014.html", "Cəbrayıl rayonu; plan: 2027"),
    ("Abşeron–Qaradağ KES", "kulek", 240, "tikilir", None, 40.22, 49.55, "https://interfax.com/newsroom/top-stories/116384/", "Masdar layihəsi; yer təxminidir"),
]
# GPPD-dəki köhnəlmiş rəqəmlərin yenilənməsi
DUZELIS = {"Azərbaycan İES": (1800, 1981, "https://interfax.com/newsroom/top-stories/112241/",
                              "GPPD 2400 MW göstərir; 7-ci və 8-ci bloklar 2025-də 8 Noyabr ES-ə birləşdirilib")}

def build_plants():
    raw = urllib.request.urlopen(GPPD_URL, timeout=120).read()
    g = pd.read_csv(io.BytesIO(raw), low_memory=False)
    g = g[g.country == "AZE"]
    rows, baki = [], []
    for _, r in g.iterrows():
        ad, nov = GPPD_AD[r["name"]]
        mw, il, menbe, qeyd = float(r.capacity_mw), (int(r.commissioning_year) if pd.notna(r.commissioning_year) else None), GPPD_SRC, ""
        if ad in DUZELIS:
            mw, il, menbe, qeyd = DUZELIS[ad]
        row = dict(ad=ad, novu=nov, mw=mw, status="isleyir", il=il, lat=round(float(r.latitude), 4),
                   lon=round(float(r.longitude), 4), koordinat="dəqiq (GPPD)", menbe=menbe, qeyd=qeyd)
        (baki if ad in ("Bakı ES", "Bakı İEM") else rows).append(row)
    if baki:  # eyni koordinatda olan iki stansiya bir nöqtədə
        b0 = baki[0]
        rows.append(dict(b0, ad="Bakı ES və Bakı İEM", mw=sum(b["mw"] for b in baki), il=None,
                         qeyd="Eyni ərazidə iki stansiya: " + ", ".join(f'{b["ad"]} {b["mw"]:.0f} MW' for b in baki)))
    for ad, nov, mw, st, il, lat, lon, menbe, qeyd in YENI:
        rows.append(dict(ad=ad, novu=nov, mw=float(mw), status=st, il=il, lat=lat, lon=lon,
                         koordinat="təxmini", menbe=menbe, qeyd=qeyd))
    return pd.DataFrame(rows).sort_values("mw", ascending=False).reset_index(drop=True)

def build_mix(df):
    az = df[(df.country == "Azerbaijan") & df.year.between(*YEARS)]
    m = pd.DataFrame({"il": az.year.astype(int), "neft": az.oil_electricity, "qaz": az.gas_electricity,
                      "su": az.hydro_electricity, "kulek": az.wind_electricity, "gunes": az.solar_electricity,
                      "diger": az.other_renewable_electricity.fillna(0) + az.biofuel_electricity.fillna(0)})
    return m.fillna(0).round(3).reset_index(drop=True)

def build_region(df, iso_list):
    d = df[df.iso_code.isin(iso_list) & df.year.between(*YEARS)]
    r = pd.DataFrame({"iso3": d.iso_code, "il": d.year.astype(int), "qaz": d.gas_share_elec,
                      "berpa": d.renewables_share_elec, "gk": d.solar_share_elec.fillna(0) + d.wind_share_elec.fillna(0),
                      "karbon": d.carbon_intensity_elec})
    r.loc[d.solar_share_elec.isna() & d.wind_share_elec.isna(), "gk"] = None
    return r.dropna(subset=["qaz", "berpa", "karbon"], how="all").round(1).reset_index(drop=True)

def checks(owid, off, gap, cap):
    errs = []
    # 1) Hər ölkə üçün ən azı 20 il data
    for c, n in owid.groupby("olke").size().items():
        if n < 20: errs.append(f"{c}: cəmi {n} il")
    # 2) Paylar 0–100 aralığında
    for col in ["qaz_payi","berpa_payi","gunes_kulek_payi","su_payi"]:
        bad = owid[(owid[col] < 0) | (owid[col] > 100.5)]
        if len(bad): errs.append(f"{col} aralıqdan kənar: {len(bad)} sətir")
    # 3) Rəsmi data: mənbələr cəmi ümumiyə bərabərdir (±1 GWh)
    s = off.istilik_gwh + off.su_gwh + off.kulek_gwh + off.gunes_gwh + off.tullanti_gwh
    for d, a, b in zip(off.dovr, s, off.umumi_gwh):
        if abs(a - b) > 1: errs.append(f"{d}: mənbələr cəmi {a:.1f} ≠ ümumi {b}")
    # 4) Güc: 2023 və 2025 üçün istilik + bərpa ≈ ümumi payı ilə uyğun
    for _, r in cap.dropna().iterrows():
        calc = r.berpa_mw / r.umumi_mw * 100
        if abs(calc - r.berpa_payi) > 0.2: errs.append(f"{r.tarix}: pay {calc:.1f} ≠ {r.berpa_payi}")
    return errs

if __name__ == "__main__":
    df = load_owid()
    owid = build_owid(df); off = build_official(); gap = build_gap(owid); cap = build_capacity()
    errs = checks(owid, off, gap, cap)
    if errs:
        print("YOXLAMA XƏTALARI:", *errs, sep="\n - "); sys.exit(1)
    facts = build_facts()
    import os
    plants = build_plants(); mix = build_mix(df)
    geo_txt = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "geo.js"), encoding="utf-8").read()
    iso_list = sorted(set(re.findall(r'"iso3":"([A-Z]{3})"', geo_txt)))
    region = build_region(df, iso_list)
    assert (plants.mw > 0).all() and plants.lat.between(38, 42).all() and plants.lon.between(44.5, 51).all(), "stansiya datası xətalı"
    assert abs(mix[mix.il == 2024][["neft","qaz","su","kulek","gunes","diger"]].sum(axis=1).iloc[0] - 27.84) < 0.5, "qarışıq cəmi uyğun gəlmir"
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
    os.makedirs(out, exist_ok=True)
    bundle = {}
    def save(df, name, key, giris):
        df.to_csv(os.path.join(out, name + ".csv"), index=False)
        bundle[key] = {"rows": json.loads(df.to_json(orient="records", force_ascii=False)), "giris": giris}
    save(owid, "elektrik_owid", "owid", OWID_URL)
    save(off, "az_resmi", "resmi", "Energetika Nazirliyi")
    save(gap, "data_bosluqu", "bosluq", OWID_URL + " + Energetika Nazirliyi")
    save(cap, "guc_hedef", "guc", "Energetika Nazirliyi")
    save(facts, "faktlar", "faktlar", "Rəsmi bəyanatlar")
    save(plants, "stansiyalar", "stansiyalar", GPPD_URL + " + rəsmi bəyanatlar")
    save(mix, "qarisiq_az", "qarisiq", OWID_URL)
    save(region, "region", "region", OWID_URL)
    import datetime
    bundle["_yaradilib"] = datetime.date.today().isoformat()
    with open(os.path.join(out, "data.js"), "w", encoding="utf-8") as f:
        f.write("// pipeline.py tərəfindən avtomatik yaradılıb. Əl ilə dəyişməyin.\n")
        f.write("window.AE_DATA = " + json.dumps(bundle, ensure_ascii=False, allow_nan=False) + ";\n")
    print("OK:", len(plants), "stansiya |", len(region), "region sətri |", len(owid), "OWID |", len(off), "rəsmi |", len(gap), "boşluq |", len(cap), "güc |", len(facts), "fakt")
