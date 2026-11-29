"""
Kollokvium layihəsi — Format A, Sahə 4 (Enerji və iqlim)
Data pipeline: açıq datanı yükləyir, təmizləyir, yoxlayır və sayt üçün data/ qovluğunu yaradır
(data/*.csv və data/data.js). İşlətmək: pip install pandas && python pipeline.py

Mənbələr:
  1) Our World in Data, Energy dataset (Ember + Energy Institute əsasında)
     https://github.com/owid/energy-data
  2) Azərbaycan Energetika Nazirliyinin operativ məlumatları (press-relizlər, URL-lər CSV-də)
"""
import io, sys, json, urllib.request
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
    import datetime
    bundle["_yaradilib"] = datetime.date.today().isoformat()
    with open(os.path.join(out, "data.js"), "w", encoding="utf-8") as f:
        f.write("// pipeline.py tərəfindən avtomatik yaradılıb. Əl ilə dəyişməyin.\n")
        f.write("window.AE_DATA = " + json.dumps(bundle, ensure_ascii=False, allow_nan=False) + ";\n")
    print("OK:", len(owid), "OWID |", len(off), "rəsmi |", len(gap), "boşluq |", len(cap), "güc |", len(facts), "fakt")
