# الحالة 1: غليان المسبح - أثر فرق الحرارة ΔTe
# الطالب: أنس عبد الحكيم السعيد الميساوي
# المقرر: انتقال الحرارة - أ. إيناس الثني

import math
import matplotlib.pyplot as plt

# ---------- 1) خصائص الماء المشبع عند 100 درجة (جدول A.6 في الكتاب) ----------
g = 9.81            # تسارع الجاذبية  m/s2
rho_l = 957.9       # كثافة السائل  kg/m3
rho_v = 0.5955      # كثافة البخار  kg/m3
hfg = 2257000       # الحرارة الكامنة  J/kg
sigma = 0.0589      # التوتر السطحي  N/m
mu_l = 0.000279     # لزوجة السائل  N.s/m2
cp_l = 4217         # الحرارة النوعية للسائل  J/kg.K
Pr_l = 1.76         # عدد برانتل للسائل
Csf = 0.0128        # ثابت السطح: ماء مع نحاس مصقول (جدول 10.1)


# ---------- 2) معادلة Rohsenow: تحسب الفيض الحراري q ----------
def rohsenow(dTe):
    part1 = mu_l * hfg
    part2 = math.sqrt(g * (rho_l - rho_v) / sigma)
    part3 = (cp_l * dTe / (Csf * hfg * Pr_l)) ** 3
    q = part1 * part2 * part3
    return q


# ---------- 3) معادلة Zuber: الفيض الحرج q_max ----------
q_max = 0.149 * hfg * rho_v * (sigma * g * (rho_l - rho_v) / rho_v ** 2) ** 0.25


# ---------- 4) التأكد من الكود بمثال 10.1 في الكتاب ----------
q18 = rohsenow(18)
print("Check: q at dTe = 18 C =", round(q18 / 1000, 1), "kW/m2   (book = 836 kW/m2)")
print("Critical heat flux q_max =", round(q_max / 1000), "kW/m2")

# بما أن q تتناسب مع ΔTe أس 3، نحسب ΔTe التي يصل عندها q إلى q_max
dTe_max = 18 * (q_max / q18) ** (1 / 3)
print("q reaches q_max at dTe =", round(dTe_max, 1), "C")
print()


# ---------- 5) نغيّر ΔTe من 5 إلى 20 بخطوة 1.5 (11 نقطة) ----------
dTe_list = [5, 6.5, 8, 9.5, 11, 12.5, 14, 15.5, 17, 18.5, 20]
q_list = []
h_list = []

print("No   dTe(C)   q(kW/m2)   h(kW/m2.K)   change(%)")

for i in range(len(dTe_list)):
    dTe = dTe_list[i]
    q = rohsenow(dTe)
    h = q / dTe
    q_list.append(q / 1000)       # نحوّلها إلى kW
    h_list.append(h / 1000)

    if i == 0:
        change = "-"
    else:
        change = round((q_list[i] - q_list[i - 1]) / q_list[i - 1] * 100, 1)

    print(i + 1, "   ", dTe, "   ", round(q_list[i], 1), "   ", round(h_list[i], 2), "   ", change)


# ---------- 6) الرسم البياني ----------
plt.figure(figsize=(11, 4.4))

plt.subplot(1, 2, 1)
plt.plot(dTe_list, q_list, "o-", color="red", label="q (Rohsenow)")
plt.axhline(q_max / 1000, linestyle="--", color="black", label="q_max (Zuber)")
plt.title("Heat flux vs dTe")
plt.xlabel("dTe = Ts - Tsat  (C)")
plt.ylabel("q  (kW/m2)")
plt.grid()
plt.legend()

plt.subplot(1, 2, 2)
plt.plot(dTe_list, h_list, "s-", color="blue", label="h = q / dTe")
plt.title("h vs dTe")
plt.xlabel("dTe = Ts - Tsat  (C)")
plt.ylabel("h  (kW/m2.K)")
plt.grid()
plt.legend()

plt.tight_layout()
plt.savefig("fig_case01_pool_boiling.png", dpi=300)
plt.show()
