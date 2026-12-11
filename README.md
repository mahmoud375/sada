# Sada (صدى) — Room Acoustics Simulator

## Contents

1. [What Sada is](#1-what-sada-is)
2. [How to run it](#2-how-to-run-it)
3. [Lecture 6 explained from zero](#3-lecture-6-explained-from-zero)
4. [The two worked problems](#4-the-two-worked-problems)
5. [Every screen of the app](#5-every-screen-of-the-app)
6. [Five-minute demo script](#6-five-minute-demo-script)
7. [Likely questions from the professor](#7-likely-questions-from-the-professor)
8. [Project structure and tech stack](#8-project-structure-and-tech-stack)

---

## 1. What Sada is

Sada means "echo" in Arabic. When you talk in a room, your voice bounces off the walls, floor and ceiling many times before it dies out. In a classroom with hard tiles and bare plaster, those echoes pile up and speech becomes muddy, so students at the back cannot understand the lecturer. Sada lets you describe a room in 12 simple questions, draws it to scale, and computes how long the sound lingers (T60), how loud it is at every seat, and which surface you should treat first. Every number comes from the equations of Lecture 6, and the app shows the full worked solution in the lecture's own style. You can also **hear** the room: record your voice and listen to how it would sound at any seat.

<div dir="rtl">

**يعني إيه صدى؟**

لما تتكلم في أوضة، صوتك بيخبط في الحيطان والأرض والسقف كذا مرة قبل ما يختفي. في فصل أرضه سيراميك وحيطانه محارة، الصدى ده بيتراكم والكلام بيبقى "معجّن"، والطلبة اللي ورا مش بيفهموا الدكتور. صدى بيخليك توصف الأوضة في 12 سؤال سهلين، وبيرسمهالك بالمقاس، وبيحسب الصوت بيفضل قد إيه (T60)، وعالي قد إيه عند كل كرسي، وأنهي سطح لازم تعالجه الأول. كل رقم جاي من معادلات Lecture 6، والبرنامج بيعرض الحل خطوة بخطوة بنفس أسلوب المحاضرة. وكمان تقدر **تسمع** الأوضة: تسجل صوتك وتسمعه كأنك قاعد في أي كرسي.

</div>

---

## 2. How to run it

You need **uv** (Python package manager) and **Node.js 18+**. From the project folder:

```bash
./run.sh
```

This script installs everything, starts the backend, waits until it is healthy, then starts the frontend.

| What | Address |
|---|---|
| The app (open this in the browser) | http://localhost:5173 |
| Backend API | http://localhost:8077/api |
| Health check | http://localhost:8077/api/health returns `{"status":"ok"}` |

The backend port comes from the environment variable `SADA_API_PORT` (default **8077**). To use another port:

```bash
SADA_API_PORT=9000 ./run.sh
```

Press **Ctrl-C** to stop both servers.

Run the tests:

```bash
cd backend && uv run pytest -q
```

```bash
cd frontend && npx tsc --noEmit && npm run build
```

The backend tests (114 of them) check every equation against the lecture's numbers, including Example Problems 1 and 3.

<div dir="rtl">

**إزاي تشغله؟**

محتاج **uv** و **Node.js 18** أو أحدث. من فولدر المشروع اكتب `./run.sh` وبس.

السكريبت بينزّل كل حاجة، ويشغل الـ backend، يستنى لحد ما يبقى جاهز، وبعدين يشغل الـ frontend.

افتح المتصفح على http://localhost:5173 وده البرنامج نفسه.

الـ backend شغال على port رقم 8077، وده بييجي من المتغير `SADA_API_PORT`. لو عايز port تاني اكتب `SADA_API_PORT=9000 ./run.sh`.

عشان توقف كل حاجة دوس **Ctrl-C**.

عشان تشغل الـ tests استخدم الأمرين اللي فوق. الـ backend فيه 114 test بيتأكدوا إن كل معادلة بتطلع نفس أرقام المحاضرة.

</div>

---

## 3. Lecture 6 explained from zero

We follow the lecture's order. For each equation: the formula, the symbols, what it means, and a tiny example. The examples use two rooms:

- **The default classroom** in Sada: 10 × 8 × 3.2 m, so V = 256 m³ and A ≈ 20.0 m².
- **Example Problem 1** from the lecture: 8 × 4 × 2.8 m, so V = 89.6 m³ and A = 55.43 m².

Speed of sound: **c = 343 m/s** (air at about 20 °C).

<div dir="rtl">

هنمشي بنفس ترتيب المحاضرة. كل معادلة هنكتبها، ونشرح كل رمز، ومعناها في الحقيقة، ومثال صغير بالأرقام.

الأمثلة على أوضتين: الفصل الافتراضي في البرنامج (10 × 8 × 3.2 متر)، والأوضة بتاعة Example Problem 1 في المحاضرة (8 × 4 × 2.8 متر).

سرعة الصوت في الهوا c = 343 m/s.

</div>

### 3.1 Reverberation and T60

When a source stops, you stop hearing the **direct** sound after r/c seconds (the time it needs to travel distance r). But the **reflected** sound keeps arriving from all directions and slowly fades. This lingering is called **reverberation**.

**Reverberation time T (also written T60)** is the time for the sound to drop by **60 dB** after the source stops. 60 dB means the intensity falls to one millionth of its starting value.

The lecture says classrooms should have **T = 0.4–0.6 s**, and many real classrooms have **1 s or more**, which is poor for speech.

Example: Sada's default classroom (tiles, plaster, painted concrete) has T60 = 2.06 s. That is more than three times the target, so the verdict is "Speech gets muddy".

<div dir="rtl">

**يعني إيه reverberation و T60؟**

لما مصدر الصوت يسكت، الصوت المباشر بيوصلك وبيخلص بسرعة. لكن الانعكاسات بتفضل جاية من كل اتجاه وبتضعف بالراحة. الصوت اللي "بيفضل معلّق" ده اسمه reverberation.

الـ T60 هو الوقت اللي الصوت بياخده عشان يقل 60 dB بعد ما المصدر يسكت. يعني الشدة تبقى واحد على مليون من أولها.

المحاضرة بتقول الفصل المثالي يبقى T بين 0.4 و 0.6 ثانية. فصول كتير عندنا بتبقى ثانية أو أكتر، وده وحش للكلام.

مثال: الفصل الافتراضي في البرنامج (سيراميك ومحارة) الـ T60 بتاعه 2.06 ثانية، يعني أكتر من 3 أضعاف المطلوب، فالبرنامج بيقول "Speech gets muddy".

</div>

### 3.2 Absorption coefficient α

$$\alpha = 1 - r^2$$

| Symbol | Meaning | Unit |
|---|---|---|
| α | absorption coefficient: the fraction of sound energy a surface does **not** reflect back | none (0 to 1) |
| r | reflection coefficient: the ratio of reflected to incident sound pressure | none |

Energy goes with pressure squared, so r² is the fraction of energy reflected and 1 − r² is what the surface keeps (absorbs or lets through).

Think of a **mirror** and a **sponge**. Ceramic tiles are a mirror for sound (α = 0.01: 99% bounces back). Thick carpet is a sponge (α = 0.57). An open gap under a door has α = 1: sound goes out and never comes back.

All α values in Sada are at **500 Hz**, the frequency the lecture uses.

Example: if a surface reflects 90% of the pressure (r = 0.9), then α = 1 − 0.81 = **0.19**.

<div dir="rtl">

**الـ absorption coefficient α**

α هو نسبة طاقة الصوت اللي السطح **مش** بيرجّعها. رقم من 0 لـ 1.

r هو نسبة الضغط اللي بيرجع. الطاقة بتمشي مع مربع الضغط، عشان كده r² هي الطاقة اللي رجعت، و 1 − r² هي اللي السطح "شربها".

فكّر في **مراية** و**سفنجة**. السيراميك زي المراية للصوت: α = 0.01 يعني 99% بيرجع. الموكيت التقيل زي السفنجة: α = 0.57. الفتحة اللي تحت الباب α بتاعتها 1، لأن الصوت بيخرج ومش بيرجع.

كل قيم α في البرنامج عند 500 Hz، زي المحاضرة.

مثال: لو السطح بيرجّع 90% من الضغط (r = 0.9) يبقى α = 1 − 0.81 = 0.19.

</div>

### 3.3 Total absorption A and average absorption ᾱ (Eq. 11.3)

$$A = \sum S_i \alpha_i = S_1\alpha_1 + S_2\alpha_2 + \dots \qquad \bar\alpha = \frac{S_1\alpha_1 + S_2\alpha_2 + \dots}{S_1 + S_2 + \dots} = \frac{A}{S}$$

| Symbol | Meaning | Unit |
|---|---|---|
| Sᵢ | area of surface i (walls, floor, door, window...) | m² |
| αᵢ | absorption coefficient of that surface | none |
| A | total absorption ("how many square metres of perfect sponge the room is worth") | m² Sabine |
| S | total surface area of the room | m² |
| ᾱ | average absorption coefficient of the whole room | none |

A is like adding up how much every surface "drinks". 10 m² of a material with α = 0.5 is worth 5 m² of open window.

Example (Problem 1): A = 55.43 m² and S = 131.2 m², so ᾱ = 55.43 / 131.2 = **0.42**.

<div dir="rtl">

**الامتصاص الكلي A ومتوسط الامتصاص ᾱ**

A هو مجموع (مساحة كل سطح × الـ α بتاعه). كأنك بتجمع كل سطح "بيشرب" قد إيه من الصوت. وحدته m² Sabine.

يعني 10 متر مربع من خامة α بتاعتها 0.5 قيمتهم زي 5 متر مربع شباك مفتوح.

ᾱ هو المتوسط: A مقسومة على المساحة الكلية للأوضة S.

مثال (Problem 1): A = 55.43 و S = 131.2، يبقى ᾱ = 0.42.

</div>

### 3.4 Growth of sound (Eq. 11.5, 11.6, 11.8)

When you switch a source on in a room, the sound does not reach its full level instantly. It builds up like water filling a bathtub that also has a drain: it rises fast at first, then levels off when what comes in equals what is absorbed.

$$E = \frac{4W}{Ac}\left(1 - e^{-\frac{Ac}{4V}t}\right) \quad (11.5)$$

$$I = \frac{W}{A}\left(1 - e^{-\frac{Ac}{4V}t}\right) \quad (11.6)$$

$$p^2 = \frac{4W\rho_0 c}{A}\left(1 - e^{-\frac{Ac}{4V}t}\right) \quad (11.8)$$

| Symbol | Meaning | Unit |
|---|---|---|
| E | sound energy density (energy stored in each m³ of air) | J/m³ |
| I | reverberant sound intensity | W/m² |
| p | sound pressure (root mean square) | Pa |
| W | sound power of the source | W |
| A | total absorption | m² |
| c | speed of sound, 343 | m/s |
| V | room volume | m³ |
| ρ₀ | density of air, about 1.21 | kg/m³ |
| t | time since the source was switched on | s |

When t is large, the bracket becomes 1 and we get the **steady state** (the bathtub is full):

$$E_\infty = \frac{4W}{Ac} \qquad p^2_\infty = \frac{4W\rho_0 c}{A}$$

The speed of the build-up is set by the **time constant**:

$$\tau = \frac{4V}{Ac}$$

After one τ the sound is at 63% of its final value, and after 5τ it is at 99%.

Example (default classroom, W = 0.01 W, which is 100 dB of sound power):

- τ = 4 × 256 / (20 × 343) = **0.149 s**.
- E∞ = 4 × 0.01 / (20 × 343) = **5.8 × 10⁻⁶ J/m³**.
- I∞ = 0.01 / 20 = **5 × 10⁻⁴ W/m²**.
- p²∞ = 4 × 0.01 × 1.21 × 343 / 20 = 0.83, so p ≈ **0.91 Pa**.

More absorption (bigger A) means a **lower** final level and a **faster** build-up.

<div dir="rtl">

**نمو الصوت (Growth of sound)**

لما تشغل مصدر صوت في أوضة، الصوت مش بيوصل لأعلى قيمة على طول. بيعلى زي بانيو بتملاه وفيه بلاعة مفتوحة: يعلى بسرعة في الأول، وبعدين يثبت لما اللي داخل يساوي اللي بيتمتص.

E هي طاقة الصوت في كل متر مكعب هوا. I هي شدة الصوت. p هو ضغط الصوت. W هي قدرة المصدر بالوات. ρ₀ هي كثافة الهوا (حوالي 1.21).

لما الوقت يطول، القوس بيبقى 1، ونوصل للـ steady state (البانيو اتملى): E∞ = 4W/(Ac).

السرعة اللي الصوت بيعلى بيها بيحددها الـ time constant: τ = 4V/(Ac). بعد τ واحدة الصوت بيبقى 63% من قيمته النهائية، وبعد 5τ بيبقى 99%.

مثال (الفصل الافتراضي): τ = 0.149 ثانية، و p حوالي 0.91 Pa.

كل ما A تزيد، المستوى النهائي يقل والصوت يوصل له أسرع.

</div>

### 3.5 Decay of sound (Eq. 11.10, 11.11, 11.12) and decay rate D

When the source stops, the energy drains away exponentially:

$$E = E_0\, e^{-\frac{Ac}{4V}t} \quad (11.10) \qquad \frac{I}{I_0} = e^{-\frac{Ac}{4V}t} \quad (11.11)$$

Converting to decibels (10 log₁₀ e = 4.343, and 4.343 / 4 ≈ 1.087):

$$\Delta IL = 10\log\frac{I}{I_0} = -1.087\,\frac{Act}{V} \quad (11.12)$$

So the level falls in a **straight line** in dB, at the decay rate:

$$D = 1.087\,\frac{Ac}{V} \quad \text{dB/s}$$

| Symbol | Meaning | Unit |
|---|---|---|
| E₀, I₀ | energy density and intensity at the moment the source stops | J/m³, W/m² |
| ΔIL | change in intensity level since the source stopped | dB |
| D | how many decibels are lost every second | dB/s |

Example (default classroom): D = 1.087 × 20 × 343 / 256 = **29.1 dB/s**. Half a second after the source stops, the level is 14.6 dB lower.

<div dir="rtl">

**اضمحلال الصوت (Decay of sound)**

لما المصدر يسكت، الطاقة بتقل بشكل exponential، زي البانيو وهو بيفضى.

لو حولناها لـ dB، المستوى بيقل في **خط مستقيم**. الـ decay rate D هو عدد الـ dB اللي بتضيع كل ثانية: D = 1.087Ac/V.

الرقم 1.087 جاي من تحويل الـ e لـ dB: 4.343 مقسومة على 4.

مثال (الفصل الافتراضي): D = 29.1 dB في الثانية. يعني بعد نص ثانية الصوت يقل 14.6 dB.

</div>

### 3.6 Sabine's equation (Eq. 11.13 and 11.14)

T60 is the time for a 60 dB drop, so T = 60 / D:

$$T = \frac{60}{D} = \frac{55.2\,V}{Ac} \quad (11.13)$$

With c = 343 m/s, 55.2 / 343 = 0.161:

$$T = 0.161\,\frac{V}{A} \quad (11.14)$$

| Symbol | Meaning | Unit |
|---|---|---|
| T | reverberation time (T60) | s |
| V | room volume | m³ |
| A | total absorption | m² Sabine |

This is the most important equation of the lecture. It says: **bigger rooms ring longer, more absorption rings shorter.** Doubling the absorption halves the reverberation time.

Example (default classroom): T = 0.161 × 256 / 20.0 = **2.06 s**. To reach 0.6 s we would need A = 0.161 × 256 / 0.6 ≈ 69 m², which means adding about 49 m² of absorption.

<div dir="rtl">

**معادلة Sabine**

الـ T60 هو الوقت اللي الصوت بيقل فيه 60 dB، يعني T = 60 مقسومة على D.

لو عوضنا c = 343 بيطلع الرقم 0.161، فتبقى المعادلة T = 0.161V/A.

دي أهم معادلة في المحاضرة. معناها بسيط: **الأوضة الكبيرة بترن أكتر، والامتصاص الكتير بيقلل الرنة.** لو ضاعفت A، الـ T بيقل للنص.

مثال (الفصل الافتراضي): T = 0.161 × 256 / 20 = 2.06 ثانية. عشان نوصل لـ 0.6 ثانية محتاجين A حوالي 69، يعني نزود حوالي 49 m² امتصاص.

</div>

### 3.7 Directivity Q (Eq. 11.19) and sound power level Lw

The direct sound from a point source spreads over a sphere, so it gets weaker with distance:

$$I = \frac{W\,Q}{4\pi r^2} \quad (11.19) \qquad L_W = 10\log\frac{W}{10^{-12}}$$

| Symbol | Meaning | Unit |
|---|---|---|
| r | distance from the source | m |
| Q | directivity factor | none |
| L_W | sound power level of the source, re 1 pW | dB |

**Q = 1** for a source in free space: the sound spreads over a full sphere (4πr²).
**Q = 2** for a source sitting on a hard reflecting floor: the same power goes into only half a sphere (2πr²), so the intensity doubles.

Example: W = 0.01 W (L_W = 100 dB), Q = 2, r = 2 m: I = 0.01 × 2 / (4π × 4) = **4.0 × 10⁻⁴ W/m²**. Every time you double r, the direct sound drops by 6 dB.

In Sada: an unamplified voice is L_W = 70 dB (W = 10⁻⁵ W), and a loud PA system is 108 dB.

<div dir="rtl">

**الـ Directivity Q**

الصوت المباشر من مصدر نقطي بيتوزع على كرة، فكل ما تبعد بيضعف.

L_W هو مستوى قدرة المصدر بالـ dB.

Q = 1 لو المصدر في الهوا (free space): الصوت بيتوزع على كرة كاملة.

Q = 2 لو المصدر واقف على أرض صلبة: نفس القدرة بتروح في نص كرة بس، فالشدة بتتضاعف.

كل ما المسافة تتضاعف، الصوت المباشر بيقل 6 dB.

في البرنامج: صوت دكتور من غير مايك L_W = 70 dB، و PA عالي 108 dB.

</div>

### 3.8 Direct + reverberant field (Eq. 11.22, 11.23, 11.24)

At any seat you hear two things added together: the **direct** sound (straight from the mouth, weaker with distance) and the **reverberant** sound (the "cloud" of reflections, almost the same everywhere in the room):

$$I = W\left[\frac{Q}{4\pi r^2} + \frac{4}{R}\right] \quad (11.22)$$

$$L_p = L_W + 10\log\left(\frac{Q}{4\pi r^2} + \frac{4}{R}\right) \quad (11.23)$$

For a source on a hard floor (Q = 2), Q/(4πr²) = 1/(2πr²):

$$L_p = L_W + 10\log\left(\frac{1}{2\pi r^2} + \frac{4}{R}\right) \quad (11.24)$$

| Symbol | Meaning | Unit |
|---|---|---|
| L_p | sound pressure level at the listener | dB |
| Q/(4πr²) | direct part (depends on distance) | 1/m² |
| 4/R | reverberant part (same everywhere) | 1/m² |

Example (Problem 3 at 12 m): 1/(2π × 144) = 0.0011 and 4/725 = 0.0055. The reverberant part is five times bigger, so far seats mostly hear the reflections.

<div dir="rtl">

**المجال المباشر + المجال المرتد**

عند أي كرسي إنت بتسمع حاجتين مع بعض: الصوت **المباشر** (جاي من بق الدكتور على طول، وبيضعف مع المسافة)، والصوت **المرتد** reverberant (سحابة الانعكاسات، تقريباً واحدة في كل حتة في الأوضة).

L_p هو مستوى الصوت اللي بتسمعه عند الكرسي.

الجزء الأول Q/(4πr²) هو المباشر، والجزء التاني 4/R هو المرتد.

لو المصدر على أرض صلبة (Q = 2) الجزء المباشر بيبقى 1/(2πr²)، ودي المعادلة 11.24.

مثال (Problem 3 على 12 متر): الجزء المرتد أكبر من المباشر 5 مرات، يعني الكراسي البعيدة بتسمع الانعكاسات أكتر.

</div>

### 3.9 Room constant R

$$R = \frac{S\,\bar\alpha}{1 - \bar\alpha}$$

R measures how well the room kills the reverberant field. For a "dead" room (ᾱ close to 1), R becomes very large and 4/R goes to zero. For a "live" room (small ᾱ), R ≈ A.

Example (default classroom): S = 275.2 m², ᾱ = 0.073, so R = 20.0 / 0.927 = **21.6 m²**.

<div dir="rtl">

**الـ Room constant R**

R بيقيس الأوضة بتقتل الصوت المرتد قد إيه. لو الأوضة "ميتة" (ᾱ قريبة من 1)، R بتبقى كبيرة جداً والجزء 4/R بيختفي. لو الأوضة "رنانة" (ᾱ صغيرة)، R بتبقى تقريباً زي A.

مثال (الفصل الافتراضي): R = 21.6 m².

</div>

### 3.10 Critical distance r_c (derived, not in the lecture)

This one is **not printed in Lecture 6**. Sada derives it from Eq. 11.22: it is the distance where the direct part equals the reverberant part.

$$\frac{Q}{4\pi r_c^2} = \frac{4}{R} \;\Rightarrow\; r_c = \sqrt{\frac{QR}{16\pi}}$$

Closer than r_c, the direct sound wins (clear speech). Farther than r_c, the reflections win (muddy speech in a live room).

Example (default classroom): r_c = √(2 × 21.6 / 16π) = **0.93 m**. Almost every student sits in the reverberant field, which is why that room sounds bad.

<div dir="rtl">

**الـ Critical distance r_c (مشتقة، مش في المحاضرة)**

المعادلة دي **مش مكتوبة في المحاضرة**. البرنامج بيطلعها من معادلة 11.22: هي المسافة اللي الجزء المباشر فيها يساوي الجزء المرتد.

لو قاعد أقرب من r_c، الصوت المباشر هو الغالب والكلام واضح. لو أبعد، الانعكاسات هي اللي غالبة.

مثال (الفصل الافتراضي): r_c = 0.93 متر بس. يعني تقريباً كل الطلبة قاعدين في المجال المرتد، وده سبب إن الفصل ده صوته وحش.

</div>

---

## 4. The two worked problems

### 4.1 Example Problem 1: Reverberation prediction

**The problem (lecture, p. 15):** A room 8 m long, 4 m wide and 2.8 m high. The four walls are gypsum board (α = 0.05). There is a glass window 1 × 0.5 m (α = 0.18) and a plywood door 2.2 × 0.6 m (α = 0.17) with a gap 1.5 cm high under it (α = 1). Floor and ceiling have α = 0.81. Predict T at 500 Hz.

**Step 1, the volume:** V = 8 × 4 × 2.8 = **89.6 m³**.

**Step 2, the absorption, term by term (Eq. 11.3):**

| Term | Area (m²) | α | Absorption (m²) |
|---|---|---|---|
| Walls: 2(8 × 2.8) + 2(4 × 2.8) − 2.2(0.6) − (0.015)(0.6) − 1.0(0.5) | 65.371 | 0.05 | 3.269 |
| Door: (2.2)(0.6) | 1.32 | 0.17 | 0.224 |
| Gap: (0.015)(0.6) | 0.009 | 1 | 0.009 |
| Window: 1.0(0.5) | 0.5 | 0.18 | 0.090 |
| Floor: (4)(8) | 32 | 0.81 | 25.920 |
| Ceiling: (4)(8) | 32 | 0.81 | 25.920 |
| **Total A** | | | **55.43** |

**Step 3, Sabine (Eq. 11.14):**

$$T = \frac{0.161 \times 8 \times 4 \times 2.8}{55.43} = \frac{14.43}{55.43} = 0.26\ \text{s}$$

**About the printed numbers.** The lecture prints A = 32.70 m² and T = 0.82 s. With respect, these do not match the lecture's own terms:

- Adding the lecture's own terms gives 55.43 m², not 32.70 m². Floor and ceiling alone give 51.84 m².
- 0.161 × 89.6 / 32.7 = **0.44 s**, not 0.82 s. The text right below the solution says "0.44 s", so 0.44 s is probably the intended answer for A = 32.7, and 0.82 is a typo.

Sada computes from the stated inputs, so it shows **A = 55.43 m² and T = 0.26 s**, and prints the lecture's numbers beside them for comparison. All 11 rows on the Verify page pass.

<div dir="rtl">

**Example Problem 1: حساب الـ reverberation time**

**المسألة:** أوضة 8 × 4 × 2.8 متر. الحيطان gypsum board (α = 0.05). فيه شباك إزاز 1 × 0.5 (α = 0.18)، وباب خشب 2.2 × 0.6 (α = 0.17) وتحته فتحة 1.5 سم (α = 1). الأرض والسقف α = 0.81. المطلوب T عند 500 Hz.

**الخطوة 1:** الحجم V = 89.6 m³.

**الخطوة 2:** نحسب A جزء جزء زي الجدول اللي فوق. الحيطان بعد ما نطرح الباب والفتحة والشباك = 65.371 م²، في 0.05 = 3.269. الباب 0.224. الفتحة 0.009. الشباك 0.09. الأرض 25.92 والسقف 25.92. المجموع **A = 55.43 m²**.

**الخطوة 3:** نعوض في Sabine: T = 0.161 × 89.6 / 55.43 = **0.26 ثانية**.

**بخصوص الأرقام المطبوعة في المحاضرة:** المحاضرة كاتبة A = 32.70 و T = 0.82. مع كل الاحترام، الأرقام دي مش طالعة من البنود نفسها اللي في المحاضرة:

- لو جمعنا نفس البنود بيطلع 55.43 مش 32.70. الأرض والسقف لوحدهم 51.84.
- لو عوضنا بـ 32.7 بيطلع 0.161 × 89.6 / 32.7 = 0.44 ثانية، مش 0.82. والكلام اللي تحت الحل نفسه بيقول 0.44، فغالباً 0.82 غلطة مطبعية.

البرنامج بيحسب من المعطيات، فبيطلع A = 55.43 و T = 0.26، وبيعرض أرقام المحاضرة جنبها للمقارنة.

</div>

### 4.2 Example Problem 3: Sound level at a distance

**The problem (lecture):** A source with L_W = 108 dB(A) re 1 pW sits directly on an acoustically hard floor, in a room with R = 725 m². What does a sound level meter read at 12 m? And at 3 m?

Because the source is on a hard floor, **Q = 2**. The sound that would go downward is reflected up, so the power is spread over half a sphere, 2πr², instead of a full sphere, 4πr². That is why Eq. 11.24 has 1/(2πr²).

**At 12 m:**

$$L_p = 108 + 10\log\left(\frac{1}{2\pi \times 12^2} + \frac{4}{725}\right) = 108 + 10\log(0.001105 + 0.005517) = 108 - 21.8 = 86.2\ \text{dB(A)}$$

**At 3 m:**

$$L_p = 108 + 10\log\left(\frac{1}{2\pi \times 3^2} + \frac{4}{725}\right) = 108 + 10\log(0.017684 + 0.005517) = 108 - 16.3 = 91.7\ \text{dB(A)}$$

Both match the lecture exactly. The critical distance here is r_c = √(2 × 725 / 16π) = 5.37 m: at 3 m the direct sound wins, and at 12 m the reverberant sound wins.

<div dir="rtl">

**Example Problem 3: مستوى الصوت على مسافة**

**المسألة:** مصدر L_W بتاعه 108 dB(A)، موجود على أرض صلبة، في أوضة R = 725 m². الجهاز هيقرا كام على بعد 12 متر؟ وعلى 3 متر؟

عشان المصدر على أرض صلبة، يبقى **Q = 2**. الصوت اللي كان هينزل لتحت بيرتد لفوق، فالقدرة بتتوزع على نص كرة (2πr²) بدل كرة كاملة (4πr²). وده سبب إن المعادلة 11.24 فيها 1/(2πr²).

على 12 متر: L_p = 108 − 21.8 = **86.2 dB(A)**.

على 3 متر: L_p = 108 − 16.3 = **91.7 dB(A)**.

الاتنين نفس أرقام المحاضرة بالظبط. الـ r_c هنا 5.37 متر: على 3 متر الصوت المباشر هو الغالب، وعلى 12 متر الصوت المرتد هو الغالب.

</div>

---

## 5. Every screen of the app

The top bar has four tabs: **Room setup**, **Workspace**, **Verify (Lecture 6)** and **Guide** (this page).

<div dir="rtl">

فوق فيه 4 تابات: **Room setup** و **Workspace** و **Verify (Lecture 6)** و **Guide** (الصفحة دي).

</div>

### 5.1 Room setup (the 12-question wizard)

One question per page, with Back and Next. The door question has two parts (7a and 7b), so there are 13 pages but 12 questions. At the end, a summary shows every answer, and **Build room** opens the workspace.

| # | Question | Options | Why it matters |
|---|---|---|---|
| 1 | Room / event type | Lecture room, amphitheater, meeting room, auditorium, multi-purpose hall | Sets the target T60 band (0.4–0.6 s for a lecture room) and the floor area per seat |
| 2 | Room size | 8×6×3, 10×8×3.2, 15×12×4, 25×20×6, 35×25×10, and the Lecture 6 example 8×4×2.8 m | Gives V and every surface area S |
| 3 | Floor | Tiles 0.01, marble 0.01, concrete 0.02, vinyl 0.03, parquet 0.10, thin carpet 0.14, thick carpet 0.57 | A big area, so a big part of A |
| 4 | Ceiling | Painted concrete 0.02, gypsum 0.05, wood 0.10, acoustic tiles 0.81 | Usually the easiest surface to treat |
| 5 | Walls | Plaster 0.02, brick 0.02, tiles 0.01, gypsum 0.05, plywood 0.17, fabric panels 0.80 | The largest area in most rooms |
| 6 | Window curtains | None, light 0.15, heavy drapes 0.55 | Replaces the glass α (0.18) of the windows |
| 7a | Doors (2.2 × 0.9 m each) | 1 wooden 0.17, 2 wooden, 1 glass 0.18, 1 metal 0.02 | Small area, but part of the lecture's formula |
| 7b | Door gap | None, 1.5 cm (α = 1) | The lecture counts the gap as a perfect absorber |
| 8 | Windows (glass α = 0.18) | None, few (5% of wall area), several (15%), large glass walls (30%) | Glass replaces wall area |
| 9 | Seating (per empty seat) | None, plastic/wooden 0.02, tiered benches 0.03, upholstered 0.28 m² | Empty seats still absorb a little |
| 10 | Occupancy | Empty, quarter, half, full | Each person absorbs 0.45 m² Sabine. People are often the biggest absorber |
| 11 | Speaker | Voice 70 dB, mic + speakers 90 dB, loud PA 108 dB | L_W in Eq. 11.23/11.24 |
| 12 | Source position | Standing on the floor Q = 2, elevated / free space Q = 1 | Q in Eq. 11.19 and 11.22 |

The default answers give a **standard untreated classroom**: 10 × 8 × 3.2 m, tiles, plaster, painted concrete, half full (26 of 53 seats), which gives T60 = 2.06 s.

<div dir="rtl">

**Room setup (الأسئلة الـ 12)**

كل سؤال في صفحة، وفيه Back و Next. سؤال الأبواب جزئين (7a و 7b)، عشان كده 13 صفحة بس 12 سؤال. في الآخر فيه ملخص لكل الإجابات.

ليه كل سؤال مهم؟

- نوع الأوضة بيحدد الـ T60 المطلوب، وكام متر لكل كرسي.
- المقاس بيدي الحجم V ومساحة كل سطح.
- الأرض والسقف والحيطان هما أكبر مساحات، فهما أكبر جزء من A.
- الستاير بتغير الـ α بتاع الشبابيك.
- الأبواب والفتحة اللي تحتها جزء من معادلة المحاضرة.
- الشبابيك بتاخد مساحة من الحيطة.
- الكراسي الفاضية بتمتص شوية.
- كل شخص بيمتص 0.45 m² Sabine، والناس غالباً أكبر ممتص في الأوضة.
- المتكلم بيحدد L_W.
- مكان المصدر بيحدد Q.

الإجابات الافتراضية بتعمل **فصل عادي من غير أي معالجة**: T60 = 2.06 ثانية.

</div>

### 5.2 Workspace

Three columns: settings on the left, the room in the centre with analysis tabs below it, and Voice + Lecture Solution on the right.

**Top bar.** V, A, ᾱ, T60, R and r_c (hover any of them to see its equation), and the **verdict** with the target band:

| Verdict | Rule |
|---|---|
| Ideal for speech/teaching | T60 inside the band |
| Too dry / dead | T60 below the band |
| Acceptable / slightly live | up to 0.4 s above the band |
| Speech gets muddy | more than 0.4 s above the band |

**Left panel.** The same 12 answers as dropdowns, plus sliders for length, width, height, occupants and L_W. Any change recomputes everything in under a second.

**The 2D room (centre).** Drawn to scale, seen from above.

- **Doors** (orange) and **windows** (blue) can be dragged along any wall, and around a corner onto another wall. They are clamped so they never overlap or leave the wall.
- **Add door** / **Add window** buttons add a new opening in a free spot.
- **Click an opening** to edit its width, height, material, and door gap, or remove it.
- **The ★ star** is the lecturer (the source). Drag it anywhere.
- **Click the floor** to place the **listener** (green circle). A line joins them.
- **The dashed circle** is r_c around the source.
- **SPL heatmap** (toggle): the floor is coloured by L_p from Eq. 11.23 or 11.24 at about 2,500 points, blue for quiet and red for loud. Hover to read the dB value and distance.

**Lecture Solution (right).** The full worked solution for the current room, in the lecture's style, with every number substituted: V, S, A term by term (Eq. 11.3), ᾱ, T (11.14), D (11.12–11.13), τ, the steady state (11.5–11.8, with ρ₀ = 1.21 kg/m³ assumed), R, r_c (marked "derived"), the verdict, and L_p at the listener (11.24 if Q = 2, else 11.23). Each step has a **Copy** button, and **Copy all as LaTeX** copies the whole solution.

<div dir="rtl">

**الـ Workspace**

تلات عواميد: الإعدادات على الشمال، الأوضة في النص وتحتها التابات، والصوت والحل على اليمين.

**الشريط اللي فوق:** فيه V و A و ᾱ و T60 و R و r_c. لو وقفت بالماوس على أي رقم بيظهرلك المعادلة بتاعته. وفيه الحكم (verdict) على الأوضة: مثالية، ناشفة زيادة، مقبولة، أو الكلام معجّن.

**اللوحة الشمال:** نفس الـ 12 سؤال بس كقوائم، وكمان sliders للطول والعرض والارتفاع وعدد الناس و L_W. أي تغيير بيعيد الحساب في أقل من ثانية.

**الأوضة في النص:** مرسومة بالمقاس من فوق.

- الأبواب (برتقاني) والشبابيك (أزرق) تقدر تسحبهم على أي حيطة، وكمان تلف بيهم على الركنة لحيطة تانية. مش ممكن يركبوا على بعض.
- زراير Add door و Add window بيضيفوا فتحة جديدة.
- لو دوست على باب أو شباك تقدر تغير العرض والارتفاع والخامة والفتحة، أو تمسحه.
- النجمة ★ هي الدكتور (المصدر). اسحبها لأي مكان.
- لو دوست على الأرض بتحط **المستمع** (دايرة خضرا).
- الدايرة المتقطعة هي الـ r_c.
- الـ heatmap بيلون الأرض حسب مستوى الصوت: أزرق هادي وأحمر عالي.

**Lecture Solution على اليمين:** الحل كامل للأوضة الحالية بنفس أسلوب المحاضرة، والأرقام متعوضة خطوة بخطوة. كل خطوة ليها زرار Copy، و Copy all as LaTeX بينسخ الحل كله.

</div>

### 5.3 Voice: hear the room

The **Hear the room** panel lets you listen to any seat.

1. Choose a dry sound: **Record voice** (microphone, up to 30 s), **Upload .wav**, or **Test signal** (three clicks and two short tones).
2. Click the floor to place the listener.
3. Press **Play dry** (the original), **Play current** (the sound at that seat in this room), or **Play previous** (the render before your last change), and **Stop**.

The readout shows the distance, the total SPL, the direct and reverberant levels with their shares, and whether you are inside or beyond r_c. The waveforms share one time axis, so you can see the reverberant tail. Any change to the room re-renders the audio automatically after 0.3 s, and the old render moves to "previous", so you can compare before and after a change.

**How it works, in simple words.** Every room has a "fingerprint" called the **RIR** (room impulse response): what you would hear at your seat if someone popped a balloon at the source. Sada builds it from the lecture's numbers:

- A single **spike** at time r/c, with energy Q/(4πr²). This is the direct sound.
- A **tail** of random reflections with total energy 4/R that fades by 60 dB over exactly T60. This is the reverberant field.

Then it **convolves** your dry voice with the RIR. Convolution means: every tiny piece of your voice is replaced by a copy of the whole fingerprint, and all the copies are added up. Doing this directly is slow, so Sada uses the **FFT** (a fast mathematical trick that turns convolution into simple multiplication). There is no volume normalization, so a live room really sounds louder and longer.

<div dir="rtl">

**الصوت: اسمع الأوضة**

1. اختار صوت "ناشف" (dry): سجّل صوتك بالمايك (لحد 30 ثانية)، أو ارفع ملف .wav، أو استخدم Test signal (3 تكات ونغمتين).
2. دوس على الأرض عشان تحط المستمع.
3. Play dry بيشغل الصوت الأصلي. Play current بيشغل الصوت زي ما هيتسمع في الكرسي ده. Play previous بيشغل الصوت قبل آخر تغيير عملته.

أي تغيير في الأوضة بيعيد الصوت لوحده بعد 0.3 ثانية، والقديم بيروح "previous"، فتقدر تقارن قبل وبعد.

**بيشتغل إزاي ببساطة؟** كل أوضة ليها "بصمة" اسمها **RIR** (room impulse response): اللي هتسمعه في كرسيك لو حد فرقع بالونة مكان الدكتور. البرنامج بيبنيها من أرقام المحاضرة:

- خبطة واحدة عند الوقت r/c وطاقتها Q/(4πr²). ده الصوت المباشر.
- ذيل من انعكاسات عشوائية طاقتها 4/R وبتقل 60 dB في T60 بالظبط. ده الصوت المرتد.

بعدين بيعمل **convolution** لصوتك مع البصمة دي. يعني كل حتة صغيرة من صوتك بتتحط مكانها نسخة من البصمة كلها، وكل النسخ بتتجمع. الطريقة المباشرة بطيئة، فالبرنامج بيستخدم **FFT**، وده تريك رياضي بيحول الـ convolution لعملية ضرب بسيطة.

</div>

### 5.4 Analysis tabs (below the room)

- **Growth & decay:** the intensity rising with time constant τ = 4V/(Ac) (Eq. 11.6), the source switching off, and the exponential decay (11.11). A second chart shows the level falling in a straight line (11.12), with the −60 dB line and a marker at T60.
- **Absorption:** a bar for every element (walls, ceiling, floor, each door, its gap, windows, empty seats, occupants) showing its share of A (Eq. 11.3). The element that **reflects the most sound**, S(1 − α), among the surfaces you can treat, is highlighted as **"treat first"**. In the default classroom that is the walls.
- **Field vs distance:** the direct, reverberant and total L_p against distance on a log scale (Eq. 11.22–11.24), with r_c marked and a table of the four corner seats. The direct line falls 6 dB per doubling of distance, while the reverberant line stays flat.

<div dir="rtl">

**تابات التحليل (تحت الأوضة)**

- **Growth & decay:** بيرسم الصوت وهو بيعلى، وبعدين المصدر بيسكت والصوت بيقل. فيه رسمة تانية فيها المستوى بالـ dB بينزل في خط مستقيم، وعليها خط الـ −60 dB وعلامة عند الـ T60.
- **Absorption:** عمود لكل عنصر (الحيطان، السقف، الأرض، الباب، الشبابيك، الناس) بيوضح نصيبه من A. العنصر اللي **بيرجّع صوت أكتر حاجة** بيتعلم عليه "treat first"، يعني عالجه الأول. في الفصل الافتراضي ده الحيطان.
- **Field vs distance:** الصوت المباشر والمرتد والكلي مع المسافة، وعليه الـ r_c، وجدول بمستوى الصوت في الأربع أركان. المباشر بيقل 6 dB كل ما المسافة تتضاعف، والمرتد ثابت.

</div>

### 5.5 Verify (Lecture 6)

- **Example Problem 1:** a table with columns *Quantity*, *Lecture printed*, *Sada computed*, *Reference*, *Check* and *Note*. All 11 rows pass. A box compares "Sada: A = 55.43 m², T = 0.26 s" with "Lecture printed: A = 32.70 m², T = 0.82 s (text says 0.44 s)". **Open in workspace** loads the exact room, drawn to scale, so you can edit it.
- **Example Problem 3 mode:** inputs for L_W, Q and R (entered directly), a distance slider from 0.5 to 30 m, and **Reset to the lecture's values**. It shows L_p at your distance and at 3 m and 12 m, a field-vs-distance chart with 3 m and 12 m marked, and the worked solution.

<div dir="rtl">

**صفحة Verify**

- **Example Problem 1:** جدول بيقارن رقم المحاضرة برقم البرنامج لكل خطوة، والـ 11 صف كلهم pass. زرار **Open in workspace** بيفتح نفس الأوضة مرسومة بالمقاس وتقدر تعدل فيها.
- **Problem 3 mode:** تدخل L_W و Q و R بإيدك، وتحرك slider المسافة من 0.5 لـ 30 متر. بيطلعلك L_p عند المسافة دي وعند 3 و 12 متر، ورسمة عليها النقطتين، والحل خطوة بخطوة. زرار Reset بيرجّع أرقام المحاضرة.

</div>

---

## 6. Five-minute demo script

| Time | Click | Say |
|---|---|---|
| 0:00 | Open http://localhost:5173 | "Sada predicts how a room sounds, using only the equations of Lecture 6." |
| 0:30 | **Room setup**, click Next through the defaults, then **Build room** | "This is a normal untreated classroom: tiles, plaster, half full." |
| 1:00 | Point at the top bar | "T60 is 2.06 s from Sabine, Eq. 11.14. The lecture says classrooms need 0.4 to 0.6 s, so the verdict is muddy." |
| 1:30 | Click the floor near the back, then **Test signal**, then **Play current** | "This is what a student at the back hears. The tail is the reverberant field, 4/R." |
| 2:00 | Change **Ceiling** to *Suspended acoustic tiles*, then **Play previous** and **Play current** | "One change, and T60 drops. Listen to before and after." |
| 2:30 | Open the **Absorption** tab, then the **Lecture Solution** panel | "Treat first shows the surface that reflects the most. Here is the full solution with every number substituted, like in the lecture." |
| 3:00 | Drag the door to another wall, toggle the **heatmap** | "Every edit recomputes A, T60, the heatmap and the audio." |
| 3:30 | **Verify (Lecture 6)** | "Example Problem 1 term by term: A = 55.43 m², T = 0.26 s. The printed 32.70 does not equal the sum of its own terms, and 0.161 × 89.6 / 32.7 gives the 0.44 s mentioned in the text." |
| 4:15 | Scroll to **Problem 3**, move the distance slider | "Eq. 11.24 with Q = 2: 86.2 dB at 12 m and 91.7 dB at 3 m, exactly the lecture's answers." |
| 4:45 | | "So the simulator reproduces the lecture and lets you hear its equations. Thank you." |

<div dir="rtl">

**سكريبت العرض في 5 دقايق**

1. **(0:00)** افتح البرنامج وقول: "صدى بيتوقع صوت الأوضة هيبقى عامل إزاي، باستخدام معادلات Lecture 6 بس."
2. **(0:30)** ادخل Room setup، دوس Next على الإجابات الافتراضية، وبعدين Build room. قول: "ده فصل عادي من غير معالجة: سيراميك ومحارة ونصه مليان."
3. **(1:00)** شاور على الشريط اللي فوق وقول: "الـ T60 طالع 2.06 ثانية من معادلة Sabine. المحاضرة بتقول الفصل لازم يبقى من 0.4 لـ 0.6، فالحكم إن الكلام معجّن."
4. **(1:30)** دوس على الأرض في الآخر، وبعدين Test signal، وبعدين Play current. قول: "ده اللي الطالب اللي ورا بيسمعه. الذيل ده هو الصوت المرتد."
5. **(2:00)** غيّر السقف لـ Suspended acoustic tiles، وشغل Play previous وبعده Play current. قول: "تغيير واحد والـ T60 نزل. اسمعي قبل وبعد."
6. **(2:30)** افتح تاب Absorption وبعدين Lecture Solution. قول: "treat first بيوريني أكتر سطح بيرجّع صوت، وده الحل كامل بالأرقام زي المحاضرة."
7. **(3:00)** اسحب الباب لحيطة تانية وشغل الـ heatmap. قول: "أي تعديل بيعيد حساب A والـ T60 والـ heatmap والصوت."
8. **(3:30)** افتح Verify. قول: "Problem 1 بند بند: A = 55.43 و T = 0.26. الرقم المطبوع 32.70 مش مجموع البنود، ولو عوضنا بيه بيطلع 0.44 اللي مكتوبة في الكلام."
9. **(4:15)** انزل لـ Problem 3 وحرك الـ slider. قول: "معادلة 11.24 مع Q = 2 بتطلع 86.2 على 12 متر و 91.7 على 3 متر، نفس أرقام المحاضرة."
10. **(4:45)** اختم: "البرنامج بيطلع نفس نتايج المحاضرة، وبيخليكي تسمعي المعادلات. شكراً."

</div>

---

## 7. Likely questions from the professor

**Why Sabine and not Eyring?** Sabine is the equation of Lecture 6 and it is accurate when the average absorption is small to moderate (ᾱ below about 0.3), which is true for most classrooms. For very absorbent rooms, Eyring gives a shorter T. In Problem 1, ᾱ = 0.42, so Eyring would give about 0.20 s instead of 0.26 s.

**Why α at 500 Hz?** It is the middle of the speech range, and the lecture's example uses 500 Hz. Sada computes one frequency band to stay simple.

**Why 0.45 m² per person?** That is the typical absorption of one seated person at 500 Hz from standard absorption tables (about 0.4 to 0.5 m² Sabine). People are soft and clothed, so they act like sponges.

**Why is the door gap α = 1?** Sound that goes through the gap leaves the room and never comes back, exactly like a perfect absorber. The lecture says the same.

**Why don't your Problem 1 numbers match the lecture?** Sada adds up the lecture's own terms and gets 55.43 m². The printed 32.70 m² is not their sum, and the printed 0.82 s does not follow from 32.70 (that gives 0.44 s, which the text mentions).

**Where does r_c come from?** It is not in the lecture. It is derived from Eq. 11.22 by setting the direct part equal to the reverberant part, and it is labelled "derived" in the app.

**Is the audio real?** It is a model, not a measurement. The RIR has the correct direct sound, the correct reverberant energy (4/R) and the correct decay (T60), but the reflections are random noise, not traced from the real geometry.

**What are the limits of the model?**
- One frequency band (500 Hz).
- A diffuse field: the reflections are assumed to be evenly spread, as the lecture also assumes.
- No air absorption.
- No echoes, flutter or focusing from the room shape.
- The source is a point.
- c = 343 m/s (air at 20 °C).

<div dir="rtl">

**أسئلة متوقعة من الدكتورة**

**ليه Sabine ومش Eyring؟** Sabine هي معادلة المحاضرة، ودقيقة لما الامتصاص يبقى قليل أو متوسط، وده حال أغلب الفصول. لو الأوضة بتمتص كتير، Eyring بتدي رقم أقل. في Problem 1 كانت هتطلع حوالي 0.20 بدل 0.26.

**ليه 500 Hz؟** لأنها في نص ترددات الكلام، والمحاضرة نفسها حسبت عندها.

**ليه 0.45 لكل شخص؟** ده امتصاص الشخص القاعد عند 500 Hz من الجداول المعروفة. الناس طرية ولابسة هدوم، فبيشتغلوا زي السفنج.

**ليه الفتحة اللي تحت الباب α = 1؟** لأن الصوت اللي بيخرج منها مش بيرجع تاني، فهي ممتص مثالي. والمحاضرة قالت كده.

**ليه أرقامك مختلفة عن المحاضرة في Problem 1؟** البرنامج جمع نفس بنود المحاضرة وطلع 55.43. الرقم 32.70 مش مجموعهم، و 0.82 مش طالعة من 32.70 (اللي بتدي 0.44).

**الـ r_c جاية منين؟** مش في المحاضرة. طلعناها من معادلة 11.22 لما خلّينا الجزء المباشر يساوي الجزء المرتد، ومكتوب جنبها "derived".

**الصوت ده حقيقي؟** ده model مش تسجيل حقيقي. الـ RIR فيها الصوت المباشر صح، وطاقة المرتد صح، والـ T60 صح، بس الانعكاسات عشوائية ومش محسوبة من شكل الأوضة.

**إيه حدود الـ model؟** تردد واحد بس، وبيفترض إن الانعكاسات موزعة بالتساوي زي المحاضرة. مفيش امتصاص للهوا، ومفيش echo من شكل الأوضة، والمصدر نقطة، و c = 343.

</div>

---

## 8. Project structure and tech stack

**Backend** (Python 3.12, FastAPI, NumPy, SciPy, Pydantic, tested with pytest), in `backend/sada/`:

| File | What it does |
|---|---|
| `physics.py` | All the lecture equations: absorption elements, A, ᾱ, T60, τ, D, R, r_c, L_p, the heatmap, growth and decay curves, the verdict, "treat first", and `analyze()` which returns everything |
| `solution.py` | Builds the worked solution in lecture style (LaTeX strings with numbers substituted) |
| `audio.py` | Reads the .wav, builds the RIR, convolves with FFT, makes the test signal |
| `verification.py` | Example Problems 1 and 3 with the printed values and checks |
| `catalog.py`, `catalog.json` | The 12 setup questions, the α values, and turning answers into a room with doors and windows placed |
| `models.py` | The data shapes (room, opening, analysis...) |
| `main.py` | The web API: `/api/health`, `/api/catalog`, `/api/rooms/from-answers`, `/api/analyze`, `/api/render`, `/api/test-signal`, `/api/verification`, `/api/field` |

Tests are in `backend/tests/`.

**Frontend** (React 18, TypeScript, Vite, Recharts for charts, KaTeX for equations, Web Audio for playback), in `frontend/src/`:

| Folder | What it does |
|---|---|
| `wizard/` | The 12-question room setup |
| `workspace/` | The 2D room (dragging, editing, heatmap), side panel and top bar |
| `solution/` | The Lecture Solution panel |
| `voice/` | Recording, upload, playback and waveforms |
| `analysis/` | Growth & decay, absorption and field-vs-distance charts |
| `verify/` | The Verify page and Problem 3 mode |
| `guide/` | This guide, rendered from `README.md` |

Other folders:

- `docs/lecture6.pdf` is the lecture.
- `specs/001-room-acoustics-simulator/` holds the spec, plan, tasks and `quickstart.md`.
- `run.sh` starts everything.

<div dir="rtl">

**هيكل المشروع**

**الـ Backend** (Python و FastAPI و NumPy و SciPy) موجود في `backend/sada/`:

- `physics.py` فيه كل معادلات المحاضرة.
- `solution.py` بيكتب الحل خطوة بخطوة بأسلوب المحاضرة.
- `audio.py` بيبني الـ RIR وبيعمل الـ convolution بالـ FFT.
- `verification.py` فيه Problem 1 و Problem 3.
- `catalog.json` فيه الـ 12 سؤال وقيم α.
- `main.py` هو الـ API.

**الـ Frontend** (React و TypeScript و Vite و Recharts و KaTeX) موجود في `frontend/src/`، وكل فولدر فيه شاشة: `wizard` للأسئلة، و `workspace` للأوضة، و `solution` للحل، و `voice` للصوت، و `analysis` للرسومات، و `verify` للتحقق، و `guide` للدليل ده.

المحاضرة موجودة في `docs/lecture6.pdf`، والـ spec في `specs/`.

</div>
