;(()=>{
 // Only the public practice branch of lab/challenge.txt, via challengeBank(source,0).
 const advanced = [
 {
  "key": "final-waves",
  "id": "lab-v1-final-waves",
  "name": "지수·로그와 삼각함수",
  "lead": "변수를 바꿀 때 사라지는 해와 중복되는 해를 추적하세요.",
  "subject": "수능 심화",
  "hard": [
   {
    "skill": "s103",
    "title": "정수인 두 진수",
    "text": "자연수 a ≤ 100에 대하여 log₂x + log₂(a−x) = 8이 서로 다른 두 정수해를 갖는다. 가능한 a의 합은?",
    "value": 108,
    "hint": "진수의 합과 곱을 동시에 고정해 보세요.",
    "why": "두 진수는 양의 정수이고 곱은 256이다. 두 수를 교환하면 다른 해가 되므로 순서를 무시하고 서로 다른 인수쌍만 센다. 작은 인수가 4, 8인 경우에만 합이 100 이하이다. 따라서 68+40=108.",
    "level": "4점"
   },
   {
    "skill": "s109",
    "title": "접힌 한 주기",
    "text": "0 ≤ x ＜ 2π에서 ｜sin x ＋ cos x｜=√6/2의 서로 다른 모든 해를 xᵢ라 하자. Σ(6xᵢ/π)²의 값은?",
    "value": 121,
    "hint": "양변을 제곱하고 2x의 범위를 두 주기로 잡으세요.",
    "why": "제곱하면 sin 2x=1/2이다. 절댓값의 양변이 음이 아니어서 가짜 해는 없다. 12x/π는 1,5,13,17이므로 제곱합 484을 4로 나눈다.",
    "level": "4점"
   },
   {
    "skill": "s105",
    "title": "네 교점의 조건",
    "text": "u=2ˣ+4·2^(−x)라 하자. u²−au+48=0을 만족하는 서로 다른 실수 x가 정확히 네 개일 때 가능한 정수 a의 합은?",
    "value": 29,
    "hint": "u가 최솟값을 갖는 지점에서는 원상이 하나뿐입니다.",
    "why": "t=2ˣ＞0에 대해 t+4/t의 범위는 4 이상이며 4 초과인 값만 두 번 나온다. 따라서 u의 두 근이 모두 4보다 크고 달라야 한다. 판별식 양수, 축＞4, u=4에서 식의 값 양수를 합치면 2√48＜a＜16. 정수는 14,15이다.",
    "level": "고난도 4점"
   },
   {
    "skill": "s106",
    "title": "구간 양끝의 손실",
    "text": "1 ≤ m ≤ 31인 정수 m에 대하여 −5 ≤ x ≤ 5에서 ｜log₂(｜x²−m｜)｜=2의 서로 다른 해가 정확히 여섯 개가 되는 m의 합은?",
    "value": 75,
    "hint": "x²가 0일 때와 25일 때 해의 개수가 다릅니다.",
    "why": "x²의 후보는 m±4, m±1/4이다. 0＜x²≤25인 후보는 두 해, 0은 한 해를 준다. 정확히 세 후보가 0＜x²≤25를 만족하고 0은 없어야 한다. 아래로 큰 폭만 이탈하면 m=1~3, 위로 큰 폭만 이탈하면 22~24. m=25에서는 두 후보만 남는다.",
    "level": "고난도 4점"
   },
   {
    "skill": "s109",
    "title": "두 파동의 중복",
    "text": "0＜x＜π에서 cos(35x)=cos(7x)를 만족하는 서로 다른 x의 개수는?",
    "value": 27,
    "hint": "서로 다른 두 등차수열이 같은 위치를 가리키는 경우를 빼세요.",
    "why": "x/π는 (0,1)에 있는 1/14 또는 1/21의 정수배다. 두 격자에 모두 속하는 점은 분모의 최대공약수 7로 만든 격자 위에 있다. 양 끝을 빼면 13+20−6개다.",
    "level": "최상위 도전"
   },
   {
    "skill": "s163",
    "title": "반복합성의 최소 주기",
    "text": "T(x)=2x²−1, Tₖ는 T를 k번 합성한 함수이다. −1＜x＜1에서 Tₖ(x)=x가 처음 성립하는 양의 정수 k가 9이고 그때 Tₖ′(x)＜0인 x의 개수는?",
    "value": 252,
    "hint": "x=cos θ로 놓고 먼저 기울기가 음수인 전체 고정점을 센 뒤 더 짧은 주기의 부호를 조사하세요.",
    "why": "0＜θ＜π에서 Tₖ(cos θ)=cos(2ᵏθ). 미분하면 기울기는 2ᵏsin(2ᵏθ)/sin θ다. 음의 기울기는 (2ᵏ+1)θ=2jπ일 때뿐이라 2^(k−1)개다. 최소 주기 d는 k의 약수이고 기울기는 한 주기 기울기의 k/d제곱이므로 k/d가 홀수여야 한다. 9에서는 주기 1,3을 합친 T₃의 음의 고정점 4개를 뺀다. 256−4=252.",
    "level": "30번 도전"
   }
  ]
 },
 {
  "key": "final-sequence",
  "id": "lab-v1-final-sequence",
  "name": "수열과 이산 추론",
  "lead": "앞으로 한 번 계산한 뒤, 역으로 가능한 모든 경로를 복원하세요.",
  "subject": "수능 심화",
  "hard": [
   {
    "skill": "s112",
    "title": "움직이는 중앙값",
    "text": "공차가 3인 등차수열의 첫 11개 항의 절댓값 합이 최소이다. 첫 항부터 15번째 항까지의 합은?",
    "value": 90,
    "hint": "양 끝 항을 짝지어 합의 하한을 찾으세요.",
    "why": "양 끝 두 항의 절댓값 합은 두 항 차 이상이다. 모든 짝에서 하한을 달성하고 홀로 남은 중앙항까지 0이 되려면 제6항이 0이다. 따라서 aₖ=3(k−6)이고 합은 15×3×(8−6)=90.",
    "level": "4점"
   },
   {
    "skill": "s113",
    "title": "등비수열의 절댓값",
    "text": "양수인 등비수열의 공비가 2이고 첫 7개 항 중 정확히 하나가 16이다. 이 항들과 16의 차의 절댓값 합이 최소일 때 그 합의 정수 부분은?",
    "value": 80,
    "hint": "16의 위치를 오른쪽으로 한 칸 옮길 때 빠지는 큰 항과 들어오는 작은 항의 비용만 비교하세요.",
    "why": "16의 위치가 j일 때 j→j+1의 비용 차는 16(2−2^(−j)−2^(N−j)). j＜N이면 항상 음수다. 따라서 마지막 항이 16일 때 최소이며 합은 16N−32(1−2^(−N))이다. 마지막 보정량 32/2ᴺ은 1보다 작다.",
    "level": "4점"
   },
   {
    "skill": "s116",
    "title": "갈라지는 역점화",
    "text": "양의 정수 수열에서 aₖ가 짝수이면 다음 항은 aₖ/2, 홀수이면 3aₖ+1이다. a₇=5일 때 가능한 모든 a₁의 합은?",
    "value": 473,
    "hint": "역방향 홀수 가지는 현재 값이 6으로 나눈 나머지가 4일 때만 열립니다.",
    "why": "y의 직전 항은 2y이며 y≡4 (mod 6)이면 (y−1)/3도 된다. 여섯 번 거꾸로 가면 10 → {3,20} → {6,40} → {12,13,80} → {24,26,160} → {48,52,53,320}. 마지막 집합의 원소를 더한다.",
    "level": "고난도 4점"
   },
   {
    "skill": "s114",
    "title": "보이지 않는 항",
    "text": "a₁=3이고 모든 자연수 n에 대해 Σ(k=1…n) k·aₖ = n(n+1)aₙ₊₁/4 이다. a₁부터 a₁₀까지의 합은?",
    "value": 285,
    "hint": "연속한 두 식의 좌변을 빼서 한 항만 남기세요.",
    "why": "n=1에서 a₂=6. 두 식을 빼면 4naₙ=n(n+1)aₙ₊₁−n(n−1)aₙ이므로 aₙ₊₁=(n+3)aₙ/(n+1)이다. a₁=3부터 귀납하면 aₙ=(n+1)(n+2)/2. 이 값을 1부터 N까지 더하면 (N+1)(N+2)(N+3)/6−1이다.",
    "level": "고난도 4점"
   },
   {
    "skill": "s115",
    "title": "바닥함수의 역산",
    "text": "bₖ는 k 이하인 제곱수 중 가장 큰 수의 양의 제곱근이다. Σ(k=1…N)bₖ가 처음으로 500 이상이 되는 N은?",
    "value": 87,
    "hint": "값 j가 연속으로 2j+1번 나온다는 사실을 이용하세요.",
    "why": "m²−1까지의 합은 Σ(j=1…m−1)j(2j+1)=m(m−1)(4m+1)/6이다. m=9일 때 합은 444다. 이후 7항이 더 필요하므로 N=80+7이다.",
    "level": "최상위 도전"
   },
   {
    "skill": "s116",
    "title": "자기 자신이 지우는 수",
    "text": "a₁=1이다. aₙ₊₁은 앞서 기록한 모든 aᵢ와 2aᵢ를 제외한 가장 작은 자연수다. a₁₀₀의 값은?",
    "value": 149,
    "hint": "짝수 2r의 선택 여부는 r의 선택 여부와 반대입니다. 4r은 어떻게 될까요?",
    "why": "홀수는 모두 선택되고 2r은 r이 선택되지 않았을 때만 선택된다. 2로 나눈 횟수가 짝수인 수만 남는다. N 이하 개수는 N−⌊N/2⌋+⌊N/4⌋−⌊N/8⌋+⋯이다. N=149에서 149−74+37−18+9−4+2−1=100이며 이 N은 홀수라 직전 개수보다 1 크다.",
    "level": "30번 도전"
   }
  ]
 },
 {
  "key": "final-poly",
  "id": "lab-v1-final-poly",
  "name": "다항함수와 정적분",
  "lead": "접점과 교점을 분리하고, 극값과 경계값이 만드는 구간을 나누세요.",
  "subject": "수능 심화",
  "hard": [
   {
    "skill": "s126",
    "title": "한 점에서 그은 세 접선",
    "text": "곡선 y=x³−6x²에 점 (0,b)에서 서로 다른 접선을 세 개 그을 수 있다. 가능한 모든 정수 b의 합은?",
    "value": 28,
    "hint": "접점의 x좌표에 따라 접선의 y절편이 어떻게 바뀌는지 보세요.",
    "why": "접점 t에서 절편은 B(t)=−2t³+6t²이다. B′의 부호가 바뀌는 t=0,2에서 극값은 0,8이다. 3차식과 직선은 두 점에서 동시에 접할 수 없다. 두 극값 사이 정수를 더하면 28이다.",
    "level": "4점"
   },
   {
    "skill": "s136",
    "title": "접선으로 자른 넓이",
    "text": "f(x)=x³−5x+7의 한 접선이 (0,−9)를 지난다. 이 직선과 곡선이 둘러싼 유한 영역의 넓이가 S일 때 4S/3은?",
    "value": 144,
    "hint": "곡선과 접선의 차에서 중근을 먼저 빼세요.",
    "why": "절편 7−2t³=−9에서 접점 t=2. 차는 (x−t)²(x+2t)이다. u=x+2t라 두면 S는 0부터 3t까지 u(3t−u)²의 적분이므로 (3t)⁴/12. 따라서 4S/3=9t⁴.",
    "level": "4점"
   },
   {
    "skill": "s128",
    "title": "움직이는 적분창",
    "text": "G(t)는 t−1부터 t+1까지 (x²−4)²을 적분한 값이다. G(t)=k의 서로 다른 실근이 네 개가 되는 정수 k는 몇 개인가?",
    "value": 18,
    "hint": "이동하는 양쪽 끝에서의 함수값 차로 도함수를 구하세요.",
    "why": "a=4로 놓으면 G′=8t(t²+1−a). G는 짝함수이고 0에서 극대, ±√(a−1)에서 극소다. G(0)=2a²−4a/3+2/5, 극솟값은 여기서 2(a−1)²을 뺀 값이다. 열린 구간의 정수는 10~27이다.",
    "level": "고난도 4점"
   },
   {
    "skill": "s135",
    "title": "세 번 만나는 수평선",
    "text": "자연수 a,b가 1 ≤ a ＜ b ≤ 20이다. F(x)는 0부터 x까지 t(t−a)(t−b)를 적분한 값이다. F(x)=0이 서로 다른 세 실근을 갖는 순서쌍 (a,b)의 개수는?",
    "value": 90,
    "hint": "x=0은 극솟점입니다. 나머지 극솟값의 부호를 계산하세요.",
    "why": "0 왼쪽에서 F는 감소하여 0에 도달한다. 이후 a까지 증가하고 b까지 감소한 뒤 증가한다. 따라서 F(b)=b³(2a−b)/12가 음수여야 한다. b＞2a이므로 가능한 수는 Σ(20−2a), a=1부터 9까지다.",
    "level": "고난도 4점"
   },
   {
    "skill": "s123",
    "title": "미분 불가능점으로 복원",
    "text": "최고차항의 계수가 1인 사차함수 f가 f(1)=0이다. ｜f(x)｜가 미분 불가능한 점은 x=0과 x=4뿐이다. f(x)=f(1)의 서로 다른 실근을 작은 순서로 α,β,γ라 할 때, α부터 γ까지 ｜f(x)｜를 적분한 값의 15배는?",
    "value": 288,
    "hint": "영점에서 절댓값 함수가 미분 가능하려면 원함수의 미분계수가 0이어야 합니다.",
    "why": "b=4, c=1라 쓰면 0,b는 단순근이고 c는 적어도 이중근이다. 차수를 다 사용해 f=x(x−b)(x−c)². 구간 안에서 부호가 양으로 바뀌지 않으므로 x(b−x)(x−c)²을 적분한다. 결과는 b⁵/20−cb⁴/6+c²b³/6이다.",
    "level": "최상위 도전"
   },
   {
    "skill": "s129",
    "title": "합성함수의 아홉 원상",
    "text": "a=1/2, f(x)=x³−3x+a이다. f(f(x))=k/8이 서로 다른 아홉 실근을 갖게 하는 정수 k의 개수는?",
    "value": 6,
    "hint": "바깥 방정식의 세 근이 모두 안쪽 함수의 두 극값 사이에 들어가야 합니다.",
    "why": "L=a−2, U=a+2라 하자. y=f(x)는 L＜y＜U일 때만 원상 셋을 준다. f(y)=k/8의 세 근이 모두 이 구간에 있어야 하므로 (L,−1),(−1,1),(1,U)의 치역을 교차시킨다. f(L)=13/8＞L이고 f(U)＞U라서 13＜k＜20. 끝에서는 원상이 합쳐진다.",
    "level": "30번 도전"
   }
  ]
 },
 {
  "key": "final-analysis",
  "id": "lab-v1-final-analysis",
  "name": "초월함수와 극한",
  "lead": "역함수의 가지, 접점의 위치와 변화율을 함께 추적하세요.",
  "subject": "수능 심화",
  "hard": [
   {
    "skill": "s166",
    "title": "두 양의 접점",
    "text": "점 (2,b)를 지나며 y=eˣ에 접하는 두 직선의 접점 x좌표가 모두 양수다. 가능한 자연수 b의 합은? (2.718＜e＜2.719)",
    "value": 22,
    "hint": "접점이 양수라는 조건 때문에 t=0의 절편도 경계입니다.",
    "why": "a=2일 때 b=eᵗ(1+a−t). 도함수는 eᵗ(a−t)라서 t＞0에서 두 해를 가지려면 1+a＜b＜eᵃ. 따라서 4부터 7을 더한다.",
    "level": "4점"
   },
   {
    "skill": "s165",
    "title": "역함수의 누적량",
    "text": "f(x)=x+ln x (x＞0)의 역함수를 g라 한다. 1부터 5+ln 5까지 g(y)를 적분한 값은?",
    "value": 16,
    "hint": "적분변수를 y=f(x)로 바꾸면 역함수가 사라집니다.",
    "why": "상한은 f(5)이고 f′=1+1/x＞0이다. x=1부터 5까지 x(1+1/x)를 적분하면 (x²/2+x)의 끝값 차가 16이다.",
    "level": "4점"
   },
   {
    "skill": "s172",
    "title": "절댓값과 부분적분",
    "text": "0＜x≤1에서 y=x^2·｜1+3ln x｜와 x축 사이의 넓이를 S라 한다. x=0에서 함수값은 0으로 정한다. 30eS는?",
    "value": 20,
    "hint": "절댓값 속 부호가 바뀌는 점은 x^3ln x의 극점입니다.",
    "why": "m=3라 하면 (xᵐ ln x)′=x^(m−1)(1+m ln x)이다. 양 끝에서 원시함수가 0이고 최소가 −1/(me)이므로 S=2/(me)이다.",
    "level": "고난도 4점"
   },
   {
    "skill": "s158",
    "title": "유한합 뒤의 극한",
    "text": "Sₙ은 k=0부터 n까지 각각 0부터 1까지 x^(2k)(1−x^2)²을 적분한 값의 합이다. L=lim Sₙ일 때 lim n²(L−Sₙ)에 40을 곱한 값은?",
    "value": 20,
    "hint": "무한합과 적분을 바로 바꾸지 말고 유한등비합을 먼저 처리하세요.",
    "why": "m=2. 합친 피적분함수는 (1−xᵐ)(1−x^(m(n+1)))이다. L은 1−xᵐ의 적분이고 차는 1/(mn+m+1)−1/(mn+2m+1)이다. n²을 곱한 극한은 1/m이다.",
    "level": "고난도 4점"
   },
   {
    "skill": "s167",
    "title": "로그 곡선의 두 접선",
    "text": "x＞0에서 f(x)=(ln x)²−4ln x이다. y=f(x)에 점 (0,b)에서 그은 서로 다른 두 접선의 접점 x좌표를 p,q라 한다. ｜ln(p/q)｜=4일 때 100+b는?",
    "value": 99,
    "hint": "접선의 절편을 ln x에 대한 이차식으로 바꾸세요.",
    "why": "u=ln x, m=4라 두면 b=u²−(m+2)u+m. 두 근 차가 4이므로 축에서 각각 2만큼 떨어진다. b=m−(m+2)²/4+4=−1이다.",
    "level": "최상위 도전"
   },
   {
    "skill": "s159",
    "title": "합쳐지는 두 근의 비대칭",
    "text": "t＞0일 때 eˣ−x−1=t²의 두 근을 p＜0＜q라 하자. t가 0의 오른쪽에서 0으로 갈 때 −30(p+q)/t²의 극한은?",
    "value": 20,
    "hint": "두 근의 차는 t와 같은 크기지만 합에서는 1차 항이 사라집니다. 세제곱 항까지 남기세요.",
    "why": "함수는 0에서 최소이고 양쪽 끝에서 무한대로 간다. eˣ−1−x=x²/2+x³/6+o(x³) (반복 적분으로도 얻는다). 각 근을 대입하면 p/t→−√2, q/t→√2. 두 등식을 빼고 q−p로 나누면 0=(p+q)/2+(p²+pq+q²)/6+o(t²). 따라서 (p+q)/t²→−2/3.",
    "level": "30번 도전"
   }
  ]
 },
 {
  "key": "final-chance",
  "id": "lab-v1-final-chance",
  "name": "확률과 통계",
  "lead": "같은 결과를 가리키는 서로 다른 시행 순서와 표본공간을 구분하세요.",
  "subject": "수능 심화",
  "hard": [
   {
    "skill": "s144",
    "title": "합을 알고 난 뒤",
    "text": "공정한 주사위를 독립적으로 세 번 던졌다. 합이 9일 때 세 눈이 모두 다를 조건부확률이 기약분수 p/q이다. p+q는?",
    "value": 43,
    "hint": "순서가 있는 삼중항을 분모로 세고 분자는 오름차순으로 먼저 세세요.",
    "why": "양의 정수 분할을 순서 있게 센 뒤 7 이상인 한 자리를 빼면 28−3=25개다. 서로 다른 세 눈의 오름차순 조합은 126,135,234뿐이다. 분자는 3×6=18이므로 18/25이다.",
    "level": "4점"
   },
   {
    "skill": "s77",
    "title": "이웃하지 않는 짝수합",
    "text": "1부터 12까지 서로 다른 네 정수를 고른다. 어느 두 수도 연속하지 않고 네 수의 합이 짝수인 선택은 몇 가지인가?",
    "value": 66,
    "hint": "오름차순으로 세운 뒤 둘째부터 1,2,3을 차례로 빼세요.",
    "why": "변환 후 1부터 9까지 서로 다른 네 수가 되고 뺀 합 6은 짝수다. 홀수가 0,2,4개일 때로 나누면 1+6×10+5=66이다. 역변환은 간격을 하나씩 늘려 원래 조건을 보장한다.",
    "level": "4점"
   },
   {
    "skill": "s142",
    "title": "원 위의 한 쌍",
    "text": "정10각형의 꼭짓점 중 네 개를 균등하게 고른다. 양 끝점이 모두 선택된 다각형의 변이 정확히 하나일 확률을 기약분수 p/q라 할 때 p+q는?",
    "value": 31,
    "hint": "유일한 한 쌍의 위치를 고정한 후 양옆을 지우세요.",
    "why": "고를 변이 10가지다. 그 변과 바로 이웃한 점들을 제외하면 6개의 연속된 후보만 남는다. 여기서 인접하지 않는 두 점은 10가지. 유일한 변을 기준으로 하므로 중복이 없고 100/210=10/21이다.",
    "level": "고난도 4점"
   },
   {
    "skill": "s146",
    "title": "관측 뒤 주머니 추론",
    "text": "A에는 빨강 3개와 파랑 2개, B에는 빨강 1개와 파랑 5개가 있다. 두 주머니 중 하나를 균등하게 고르고 그 안에서 비복원으로 공을 세 개 무작위 추출했다. 처음 두 공의 색이 다를 때 셋째가 빨강일 확률 p/q의 p+q는? (기약분수)",
    "value": 10,
    "hint": "조건을 확인한 뒤에는 두 주머니의 확률이 더 이상 같지 않습니다.",
    "why": "처음 두 색이 다를 확률은 A에서 6/10, B에서 5/15. 이 값을 가중치로 써서 남은 빨강 비율 2/3과 0의 가중평균을 내면 3/7이다.",
    "level": "고난도 4점"
   },
   {
    "skill": "s76",
    "title": "교대 순열",
    "text": "1부터 6까지의 정수를 한 번씩 배열한다. 홀수 번째에서 다음 수로 갈 때는 증가하고 짝수 번째에서는 감소하는 배열은 몇 개인가?",
    "value": 61,
    "hint": "가장 큰 수가 들어갈 수 있는 위치별로 왼쪽과 오른쪽을 독립적으로 세세요.",
    "why": "E₀=E₁=1. 최댓값의 위치 j는 짝수이다. 나머지 n−1개 중 왼쪽 j−1개를 고르면 양쪽은 모두 증가로 시작하는 교대 배열이다. 따라서 각 짝수 j에 대해 C(n−1,j−1)Eⱼ₋₁Eₙ₋ⱼ를 합한다. E₂부터 1,2,5,16,61,272이고 마지막 합은 25+20+16이다.",
    "level": "최상위 도전"
   },
   {
    "skill": "s116",
    "title": "첫 출현의 경쟁",
    "text": "공정한 동전을 독립적으로 계속 던져 앞은 1, 뒤는 0으로 쓴다. 끝 세 자리가 처음으로 101 또는 110이 되는 순간 멈춘다. 정확히 11회에 멈췄을 때 끝이 101일 확률을 기약분수 p/q라 하자. p+q는?",
    "value": 66,
    "hint": "아직 끝나지 않은 문자열에서 다음 성공에 영향을 주는 가장 긴 꼬리만 남기세요.",
    "why": "가능한 꼬리는 빈칸, 1, 10, 11이다. 그 개수가 (a,b,c,d)이면 다음 미종료 상태는 (a+c,a,b,b+d)이다. 10에 1을 붙이는 c개는 101로, 11에 0을 붙이는 d개는 110으로 끝난다. (1,0,0,0)에서 10번 갱신하면 (c,d)=(13,40). 조건부확률은 13/53이다.",
    "level": "30번 도전"
   }
  ]
 },
 {
  "key": "final-space",
  "id": "lab-v1-final-space",
  "name": "기하와 벡터",
  "lead": "도형의 자취를 방정식으로 바꾸고 실제로 가능한 배치인지 확인하세요.",
  "subject": "수능 심화",
  "hard": [
   {
    "skill": "s178",
    "title": "초점과 내적",
    "text": "타원 x²/25+y²/9=1의 두 초점 F,G와 타원 위 점 P에 대해 벡터 FP와 GP의 내적이 −6이다. P의 y좌표를 b라 할 때 16b²은?",
    "value": 135,
    "hint": "두 초점거리의 합과 곱에서 차의 제곱을 구하세요.",
    "why": "u=FP,v=GP이면 u+v=10, FG=8. 내적은 (u²+v²−64)/2=18−uv이므로 uv=24. 따라서 ｜u−v｜=2. 두 거리 제곱의 차를 구하면 16｜x｜=10｜u−v｜이다. 타원식에 대입하면 16b²=135.",
    "level": "4점"
   },
   {
    "skill": "s179",
    "title": "점근선이 자른 넓이",
    "text": "쌍곡선 x²/a²−y²/b²=1 (a,b＞0)의 두 초점 사이 거리가 10이고 양의 기울기의 점근선 기울기가 4/3이다. 쌍곡선의 한 점에서 그은 접선이 두 점근선과 만나는 점이 A,B이다. 원점 O에 대해 삼각형 OAB의 넓이는?",
    "value": 12,
    "hint": "x/a+y/b와 x/a−y/b를 새 좌표로 두면 쌍곡선은 곱이 1인 곡선이 됩니다.",
    "why": "a²+b²=25, b/a=4/3라 (a,b)=(3,4). 새 좌표 u,v에서 uv=1의 접선 v₀u+u₀v=2는 축과 2u₀,2v₀에서 만난다. 넓이는 2이고 원래 좌표로 돌아올 때 면적 배율은 ab/2이다. 따라서 ab이다.",
    "level": "4점"
   },
   {
    "skill": "s185",
    "title": "공간 원의 최장거리",
    "text": "구 x²+y²+z²=25와 평면 x+2y+2z=9의 교선 위를 움직이는 점 P가 있다. A=(5,7,4)일 때 AP²의 최댓값은?",
    "value": 85,
    "hint": "A와 원점을 각각 평면 위에 정사영하세요.",
    "why": "교선의 중심 C=(1,2,2)이고 반지름은 4다. A−C는 법선 (1,2,2)의 2배와 평면 방향 (2,1,−2)의 1배의 합이다. 수직 거리는 6, 정사영에서 중심까지 거리는 3이다. 가장 먼 점은 정사영의 반대쪽이라 6²+7²=85.",
    "level": "고난도 4점"
   },
   {
    "skill": "s188",
    "title": "회전할 수 있는 현",
    "text": "원점 중심 반지름 5인 원 위의 두 점 P,Q가 PQ=6을 만족한다. A=(4,1), B=(2,−1)이다. PA²+QB²의 최댓값 M과 최솟값 m에 대해 (M−m)²/64는?",
    "value": 234,
    "hint": "현의 중점벡터와 현의 절반 벡터를 따로 잡아 두 회전 방향을 모두 보세요.",
    "why": "U=(P+Q)/2, V=(P−Q)/2는 수직이고 길이는 (r,s)=(4,3)다. 제곱합의 변동 부분은 −12Uₓ−4Vₓ−4Vᵧ. U=r(cos t,sin t), V=±s(−sin t,cos t)이므로 더 큰 진폭은 4√((3r+s)²+s²)이다. 범위의 폭은 진폭의 두 배라서 답은 (12+3)²+9.",
    "level": "고난도 4점"
   },
   {
    "skill": "s126",
    "title": "세 법선의 발",
    "text": "점 A=(1,7/2)에서 포물선 y=x²에 서로 다른 세 법선을 그었다. 각 법선이 그 접점에서의 접선과 수직일 때 세 접점으로 만든 삼각형 넓이를 S라 하자. 16S²은?",
    "value": 405,
    "hint": "접점의 x좌표를 근으로 갖는 삼차식을 구하고, 세 근의 차의 곱으로 넓이를 바꾸세요.",
    "why": "접선 방향 (1,2t)와 A−(t,t²)의 내적이 0이므로 t³−3t−1/2=0이다. 우변 상수가 두 극값 −2와 2 사이이므로 세 근이 다르다. 근을 u,v,w라 하면 2S=｜(u−v)(v−w)(w−u)｜. u+v+w=0, uv+vw+wu=−3을 써서 제곱을 전개하면 4S²=−4(−3)³−27(uvw)²이다. uvw=1/2를 넣으면 된다.",
    "level": "최상위 도전"
   },
   {
    "skill": "s177",
    "title": "초점현과 무게중심의 자취",
    "text": "포물선 y²=4x의 초점을 지나는 직선이 포물선과 서로 다른 P,Q에서 만난다. 두 접선의 교점을 R, 삼각형 PQR의 무게중심을 G라 한다. G와 (5,0) 사이 거리가 4일 때 서로 다른 모든 PQ 길이의 곱은?",
    "value": 144,
    "hint": "두 매개변수의 곱을 고정한 뒤 합의 제곱 하나로 자취와 현의 길이를 함께 표현하세요.",
    "why": "P=(t²,2t), Q=(u²,2u)이면 현의 방정식 (t+u)y=2x+2tu에서 tu=−1이다. 접선 ty=x+t² 등을 풀면 R=(−1,t+u). s=t+u, w=s²이면 G=((w+1)/3,s)이고 PQ=w+4. 거리 조건은 w²−19w+52=0. 두 근은 양수이고 각각 t,u를 복원할 수 있다. 서로 다른 두 길이의 곱은 52+4×19+16이다.",
    "level": "30번 도전"
   }
  ]
 },
 {
  "key": "final-beyond",
  "id": "lab-v1-final-beyond",
  "name": "30번 너머 · 종합",
  "lead": "각 문제에서 관점을 한 번 바꾸세요. 수능 범위의 개념을 낯선 상황으로 확장하는 도전입니다.",
  "subject": "수능 심화",
  "hard": [
   {
    "skill": "s109",
    "title": "주기를 잃는 합성",
    "text": "f(x)=x³−3x를 k번 합성한 함수를 fₖ라 한다. −2 ≤ x ≤ 2에서 f₄(x)=f(x)이면서 f(x)≠x인 서로 다른 x는 몇 개인가?",
    "value": 76,
    "hint": "삼배각 공식을 쓰기 위해 x를 2cos θ로 정규화하세요.",
    "why": "0 ≤ θ ≤ π에서 fₖ(2cos θ)=2cos(3ᵏθ). θ/π는 분모 39와 42인 두 격자 중 하나에 속한다. 최대공약수 3이라 양 끝을 포함해 네 점이 겹친다. 40+43−4에서 f(x)=x인 −2,0,2 세 점을 뺀다.",
    "level": "30번 너머"
   },
   {
    "skill": "s116",
    "title": "금지된 이진열의 이차 모멘트",
    "text": "길이 8의 0과 1로 된 문자열 중 1이 연이어 나오지 않는 것만 모은다. 각 문자열의 1의 개수를 제곱하여 모두 더한 값은? 맨 앞의 0도 허용한다.",
    "value": 352,
    "hint": "1이 r개인 문자열의 1의 위치를 간격이 없는 조합으로 압축하세요.",
    "why": "위치 i₁,…,iᵣ에서 0,1,…,r−1을 각각 빼면 1부터 n−r+1까지 r개 고르는 조합이 된다. 따라서 Σ r²C(n−r+1,r)이며 r=1부터의 항은 8,84,180,80다.",
    "level": "30번 너머"
   },
   {
    "skill": "s115",
    "title": "무리수 격자의 재귀",
    "text": "⌊x⌋는 x 이하인 가장 큰 정수이다. k=1부터 30까지 ⌊k√2⌋의 합은? √2의 소수 근삿값은 쓰지 않는다.",
    "value": 643,
    "hint": "√2에서 1을 떼어낸 뒤 가로와 세로를 바꿔 격자점을 다시 세세요.",
    "why": "α=√2−1, m=⌊nα⌋, S(n)=Σ⌊k√2⌋. 높이 j의 점은 k＞j/α인 n−⌊j/α⌋개다. 1/α=√2+1이므로 S(n)=n(n+1)/2+nm−m(m+1)/2−S(m). 30→12→4→1→0을 역순 대입하면 1,12,104,643를 얻는다.",
    "level": "30번 너머"
   },
   {
    "skill": "s77",
    "title": "최소 회전 주기",
    "text": "원형으로 놓인 18칸 중 6칸을 검게 칠하고 나머지는 흰색으로 둔다. 검은 칸끼리는 이웃할 수 없고, 한 바퀴보다 작은 양의 정수 칸 회전으로는 원래와 일치하지 않아야 한다. 회전만으로 같아지는 배치를 하나로 셀 때 경우의 수는?",
    "value": 75,
    "hint": "먼저 번호를 붙여 세고 작은 주기 배치를 포함·배제로 빼세요.",
    "why": "3r칸에서 검정 r개를 놓는 수 A(r)는 검정 시작점을 정하고 양의 흰 간격 r개의 합을 2r로 분할한 뒤 r로 나누어 3C(2r−1,r−1)이다. 반복 횟수는 6의 약수라 A(6)−A(3)−A(2)+A(1)=1386−30−9+3=1350. 최소 주기가 전체 길이인 경우만 남았으므로 18로 나눈다.",
    "level": "30번 너머"
   },
   {
    "skill": "s136",
    "title": "모든 삼차식 중의 최솟값",
    "text": "최고차항 계수가 1인 모든 실수 계수 삼차다항식 P에 대하여 −2부터 2까지 ｜P(x)｜를 적분한 값의 최솟값을 M이라 한다. 4M의 값은?",
    "value": 16,
    "hint": "P(x)와 −P(−x)를 평균내어도 적분값은 증가하지 않습니다. 그다음 x²으로 치환하세요.",
    "why": "삼각부등식으로 홀수 부분 (P(x)−P(−x))/2의 절댓값 적분은 원래 적분 이하이다. 따라서 x³−cx만 조사하면 충분하다. a=2이라 두고 양의 반쪽에서 u=x²로 바꾸면 0부터 a²까지 ｜u−c｜의 적분이다. 대칭인 점을 짝지으면 c=a²/2에서 최소 a⁴/4이고 이 다항식이 실제로 하한을 달성한다.",
    "level": "30번 너머"
   },
   {
    "skill": "s116",
    "title": "무한 반복과 단조성",
    "text": "양의 실수 전체에서 양의 실수로 가는 엄격히 증가하는 함수 f가 모든 x＞0에 대해 f(x)·f(f(x))=16x^6을 만족한다. f(3)+f(4)는? 연속이나 미분 가능성은 가정하지 않는다.",
    "value": 50,
    "hint": "두 초깃값을 반복 대입한 뒤 각 단계에서 두 결과의 비에 로그를 취하세요. 로그가 항상 양수여야 합니다.",
    "why": "x＞y＞0에서 n번 합성한 두 값의 비의 로그를 dₙ이라 하면 d₀=ln(x/y)이고 dₙ₊₂+dₙ₊₁=6dₙ이다. 따라서 dₙ=A·2ⁿ+B·(−3)ⁿ이다. 처음 두 항을 맞춘 뒤 점화식으로 확인할 수 있다. B가 0이 아니면 큰 n에서 부호가 교대하므로 B=0이다. d₁=2d₀이므로 f(x)=Cx^2. 대입하면 C^4=16에서 C=2이고 답은 50다.",
    "level": "30번 너머"
   }
  ]
 }
]
 const basic={name:'이차함수',hard:[
  ['함숫값 대입','f(x) = x² + 3일 때 f(−3)은?',12,'−3을 괄호로 감싸요.','(−3)² + 3 = 9 + 3 = 12'],
  ['꼭짓점의 위치','y = (x − 4)² + 2의 꼭짓점의 x좌표는?',4,'제곱 안을 0으로 만드세요.','x − 4 = 0이므로 x = 4'],
  ['구간의 최솟값','−1 ≤ x ≤ 4에서 (x − 3)² + 4의 최솟값은?',4,'축이 구간 안에 있나요?','구간 안의 x = 3에서 제곱항은 0이므로 최솟값은 4예요.'],
  ['구간 밖의 축','0 ≤ x ≤ 2에서 (x − 5)² + 1의 최솟값은?',10,'축과 가장 가까운 끝점을 찾아요.','x = 2에서 (−3)² + 1 = 10'],
  ['왼쪽 끝점','3 ≤ x ≤ 6에서 (x + 1)² − 2의 최솟값은?',14,'축 −1은 구간 왼쪽에 있어요.','x = 3에서 4² − 2 = 14'],
  ['구간의 최댓값','0 ≤ x ≤ 5에서 (x − 1)²의 최댓값은?',16,'축에서 가장 먼 끝점을 골라요.','x = 5에서 4² = 16']
 ].map(([title,text,value,hint,why])=>({title,text,value,hint,why,level:'단원 연습'}))}
 const books=[basic,...advanced],all=books.flatMap(x=>x.hard)
 // Like /history/solve, retain each attempt. The latest result alone controls the retry queue.
 const state=new Map(), journal=[]
 const dayKey=at=>new Date(at+9*3600000).toISOString().slice(0,10)
 const dayBefore=n=>dayKey(Date.now()-n*86400000)
 const clock=at=>new Date(at+9*3600000).toISOString().slice(11,16)
 function record(q,answer,ok,at=Date.now(),sample=false){
   state.set(q,{answer,ok})
   journal.push({q,answer,ok,at,sample})
 }
 record(all[2],'3',false,Date.now()-4*86400000,true)
 record(all[4],'12',false,Date.now()-2*86400000,true)
 const choiceItems=questions.map((q,i)=>({title:['꼭짓점','y절편','두 교점의 합'][i],text:q.q,why:q.why,choiceIndex:i}))
 studyStatus.logChoice=(index,choice)=>{
   const q=questions[index]
   record(choiceItems[index],q.opts[choice],q.answer===choice)
 }
 const unitItems=new Map(),track=[...all,...choiceItems]
 studyStatus.logUnit=({id,topic,title,text,answer,ok,why='',reopen})=>{
   if(!id||!topic||!title||!text||typeof ok!=='boolean'||typeof reopen!=='function')return false
   if(!unitItems.has(id)){
     const q={topic,title,text,why,reopen}
     unitItems.set(id,q)
     track.push(q)
   }
   const q=unitItems.get(id)
   q.reopen=reopen
   record(q,String(answer),ok)
   return true
 }
 studyStatus.week=()=>Array.from({length:7},(_,i)=>{
   const date=dayBefore(6-i),entries=journal.filter(x=>dayKey(x.at)===date)
   return {date,label:date.slice(5).replace('-','/'),total:entries.length,right:entries.filter(x=>x.ok).length}
 })
 studyStatus.newQuestions=()=>new Set(journal.filter(x=>!x.sample&&x.q!==all[2]&&x.q!==all[4]).map(x=>x.q)).size
 let selected=all[2],volume=basic,quota=3,drill=[],pos=0
 const el=(r,tag,text,c='')=>{
   const x=document.createElement(tag)
   if(text!==null)x.textContent=text
   x.className=c;r.append(x);return x
 }
 const btn=(r,text,fn,c='')=>{const b=el(r,'button',text,c);b.type='button';b.onclick=typeof fn==='string'?()=>show(fn):fn;return b}
 const panel=(r,t)=>el(r,'div',t,'panel')
 const flex=r=>el(r,'div',null,'flex')
 const field=(r,t,value='',type='text')=>{
   const x=el(el(r,'label',t),'input',null)
   x.type=type;x.value=value;x.autocomplete='off';x.maxLength=120;return x
 }
 const goes=(r,items)=>items.forEach(([l,k])=>btn(r,l,k,'navrow'))
 const pick=(q,key)=>{selected=q;volume=books.find(v=>v.hard.includes(q));show(key)}
 const misses=()=>track.filter(q=>state.get(q)?.ok===false)
 function reopen(q){
   if(q.reopen)return q.reopen()
   if(q.choiceIndex!==undefined){
     trial.practice=q.choiceIndex
     trial.choice=null
     return show('solve')
   }
   pick(q,state.get(q)?.ok===false?'retryone':basic.hard.includes(q)?'paperone':'hardlesson')
 }
 studyStatus.unit=()=>({
   attempts:basic.hard.filter(q=>state.get(q)?.answer!==undefined).length,
   correct:basic.hard.filter(q=>state.get(q)?.ok).length,
   errors:misses().length
 })
 studyStatus.resume=()=>pick(basic.hard.find(q=>state.get(q)?.answer===undefined)||basic.hard.find(q=>!state.get(q)?.ok)||basic.hard[0],'paperone')
 const opts=(r,fn)=>{r.replaceChildren();fn()}
 function question(r,q,mode){
   r.dataset.sheet="problem-"+q.title+"-"+q.text
   const saved=state.get(q)||{}
   el(r,'small',q.level+' · '+q.title)
   panel(r,q.text)
   const input=field(r,'숫자 답',saved.draft??saved.answer??'','number')
   const feedback=el(r,'output','')
   const actions=flex(r)
   const next=el(r,'div',null)
   const render=()=>{
     const s=state.get(q)
     next.replaceChildren()
     feedback.textContent=s?.ok===true?'정답이에요. '+q.why:s?.ok===false?'한 번 더 생각해 보세요.':''
     if(s?.draft!==undefined){feedback.textContent='답을 수정했어요. 다시 확인해 주세요.';return}
     if(!s?.ok)return
     if(mode==='retryone'){
       const list=misses()
       btn(next,list.length?'다음 오답 풀기':'오답 복습 완료',list.length?()=>reopen(list[0]):'noretries','primary')
     }else if(mode==='shuffle'){
       btn(next,pos<2?'다음 연습 문제':'세 문제 완료',pos<2?()=>{pos++;show('shuffle')}:'allowance','primary')
     }else if(mode!=='quickcheck'){
       const idx=volume.hard.indexOf(q)
       if(idx<5)btn(next,'다음 문제',()=>pick(volume.hard[idx+1],mode),'primary')
       else btn(next,'문제집으로','owned')
     }
   }
   input.oninput=()=>{state.set(q,{...state.get(q),draft:input.value});feedback.textContent='';next.replaceChildren()}
   const submit=()=>{
     if(!Number.isFinite(input.valueAsNumber)){feedback.textContent='숫자를 입력해 주세요.';input.focus();return}
     if(mode==='quickcheck')state.set(q,{answer:input.value,ok:input.valueAsNumber===q.value})
     else record(q,input.value,input.valueAsNumber===q.value)
     render()
   }
   input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();submit()}}
   const entry=document.createElement('div')
   entry.className='numberEntry'
   input.parentElement.before(entry)
   entry.append(input.parentElement)
   btn(entry,'정답 확인',submit,'primary')
   const tip=el(r,'p','')
   btn(actions,'첫 단서',()=>tip.textContent=tip.textContent?'':q.hint)
   btn(actions,'풀이와 정답',()=>tip.textContent=q.why+' · 정답 '+q.value)
   btn(r,'오답 노트','retrylist')
   render()
 }
 live.hard=r=>{
   for(const v of advanced){
     const n=v.hard.filter(q=>state.get(q)?.ok).length
     btn(r,v.name+' · '+n+'/6',()=>pick(v.hard.find(q=>!state.get(q)?.ok)||v.hard[0],'hardlesson'),'navrow')
   }
 }
 function book(r,k){
   if(k==='paperone'&&volume!==basic){volume=basic;selected=basic.hard[0]}
   if(k==='hardlesson'&&volume===basic){volume=advanced[0];selected=volume.hard[0]}
   el(r,'h3',volume.name)
   const bar=flex(r)
   bar.className='questionTabs'
   volume.hard.forEach((q,i)=>{
     const ok=state.get(q)?.ok
     const b=btn(bar,(ok?'✓ ':ok===false?'× ':'')+(i+1),()=>pick(q,k))
     b.setAttribute('aria-pressed',String(q===selected))
   })
   question(r,selected,k)
   btn(r,'심화 단원 목록','hard')
   if(k==='paperone')btn(r,'필기 노트','pad')
 }
 live.hardlesson=r=>book(r,'hardlesson')
 live.paperone=r=>book(r,'paperone')
 live.owned=r=>{
   for(const v of books){
     const n=v.hard.filter(q=>state.get(q)?.ok).length
     btn(r,v.name+' · '+n+'/6',()=>pick(v.hard.find(q=>!state.get(q)?.ok)||v.hard[0],v===basic?'paperone':'hardlesson'),'navrow')
   }
 }
 const checkQuestion={title:'축과의 거리',text:'0 ≤ x ≤ 2에서 (x − 4)² + 1의 최솟값은?',value:5,hint:'축 4는 구간 오른쪽에 있어요.',why:'x = 2를 대입하면 4 + 1 = 5예요.',level:'한 문제 체크'}
 const conceptQuestions=[
   {title:'제곱의 의미',text:'(−4)²의 값은?',value:16,hint:'음수를 두 번 곱해요.',why:'(−4) × (−4) = 16이에요.',level:'한 문제 체크'},
   {title:'함숫값 대입',text:'f(x) = x² + 3일 때 f(−4)는?',value:19,hint:'−4를 괄호로 묶어 대입해요.',why:'(−4)² + 3 = 19예요.',level:'한 문제 체크'},
   {title:'꼭짓점의 위치',text:'y = (x − 5)² + 2의 꼭짓점의 x좌표는?',value:5,hint:'제곱 안을 0으로 만드는 값을 찾아요.',why:'x − 5 = 0이므로 x = 5예요.',level:'한 문제 체크'},
   checkQuestion
 ]
 live.quickcheck=r=>{
   question(r,conceptQuestions[concept],'quickcheck')
   btn(r,'개념으로 돌아가기','skillinfo')
 }
 live.retryone=r=>{
   const pending=misses().filter(q=>all.includes(q))
   if(!pending.length)return misses().length?live.retrylist(r,{k:'retrylist'}):live.noretries(r)
   if(!pending.includes(selected))selected=pending[0]
   volume=books.find(v=>v.hard.includes(selected))
   question(r,selected,'retryone')
 }
 live.wrong=live.retrylist=(r,s)=>{
   const list=misses()
   if(!list.length)return live.noretries(r)
   el(r,'h3','다시 풀 문제 '+list.length+'개')
   btn(r,'첫 오답부터 풀기',()=>reopen(list[0]),'primary')
   if(s.k==='wrong')goes(r,[['약점별 복습','weak'],['기간별 풀이 기록','period']])
   const units=new Map()
   for(const q of list.filter(q=>q.reopen)){
     if(!units.has(q.topic))units.set(q.topic,{name:q.topic,hard:[]})
     units.get(q.topic).hard.push(q)
   }
   for(const v of [...books,{name:'그래프 읽기',hard:choiceItems},...units.values()]){
     const qs=v.hard.filter(q=>list.includes(q))
     if(!qs.length)continue
     el(r,'strong',v.name)
     qs.forEach(q=>btn(r,q.reopen?q.title:(v.hard.indexOf(q)+1)+'번 · '+q.title,()=>reopen(q),'navrow'))
   }
   btn(r,'풀이 기록','reviewlog')
 }
 live.noretries=r=>{
   panel(r,'다시 풀 문제가 없어요. 이전 오답은 풀이 기록에서 볼 수 있어요.')
   goes(r,[['풀이 기록','reviewlog'],['연습할 단원 찾기','owned'],['수능 심화','hard']])
 }
 let newest=true,range=7,dates=null
 const selectedPeriod=()=>dates?dates.join(' ~ '):'최근 '+range+'일'
 const inPeriod=x=>dates?dayKey(x.at)>=dates[0]&&dayKey(x.at)<=dates[1]:dayKey(x.at)>=dayBefore(range-1)
 live.period=r=>{
   const row=flex(r)
   for(const n of [1,7,30]){
     const b=btn(row,'최근 '+n+'일',()=>{range=n;dates=null;show('reviewlog')})
     b.setAttribute('aria-pressed',String(!dates&&range===n))
   }
   const start=field(r,'시작일',dates?.[0]||dayBefore(range-1),'date'),end=field(r,'종료일',dates?.[1]||dayBefore(0),'date')
   start.max=end.max=dayBefore(0)
   const out=el(r,'output','')
   btn(r,'선택한 기간 보기',()=>{
     if(!start.value||!end.value||!start.checkValidity()||!end.checkValidity()||start.value>end.value){
       out.textContent='시작일부터 오늘까지의 날짜를 순서대로 선택해 주세요.'
       return
     }
     dates=[start.value,end.value];show('reviewlog')
   },'primary')
 }
 function historyRows(r,entries,limit){
   const line=flex(r),summary=el(r,'output',''),list=el(r,'div',null)
   summary.setAttribute('aria-live','polite')
   const filterNames=['전체','정답','오답']
   let filter=0
   const controls=filterNames.map((title,i)=>btn(line,title,()=>{filter=i;render()}))
   const order=btn(line,'',()=>{newest=!newest;render()})
   function render(){
     order.textContent=newest?'최신순':'오래된순'
     controls.forEach((b,i)=>b.setAttribute('aria-pressed',String(filter===i)))
     const sorted=entries.slice().reverse().slice(0,limit).filter(x=>!filter||x.ok===(filter===1))
     if(!newest)sorted.reverse()
     summary.textContent=filterNames[filter]+' '+sorted.length+'건 · 한국 시간'
     list.replaceChildren()
     if(!sorted.length)el(list,'p','조건에 맞는 풀이가 없어요. 기간이나 정오답을 바꿔 보세요.')
     for(const x of sorted.slice(0,shown)){
       const {q,ok,at,answer}=x
       const recovered=!ok&&state.get(q)?.ok
       const label=dayKey(at).slice(5).replace('-','/')+' '+clock(at)+' · '+(ok?'정답':recovered?'오답 → 해결':'오답')+' · '+q.title
       const detail=el(list,'details',null)
       el(detail,'summary',label+(x.sample?' · 예시':''))
       el(detail,'p',q.text)
       el(detail,'strong','당시 답 · '+answer)
       if(q.why){
         const reveal=el(detail,'details',null)
         el(reveal,'summary','해설 보기')
         el(reveal,'p',q.why)
       }
       btn(detail,'같은 문제 열기',()=>reopen(q)).setAttribute('aria-label','같은 문제 열기')
     }
     if(sorted.length>shown)btn(list,'더 보기 · '+(sorted.length-shown)+'건',()=>{shown+=10;render()})
   }
   let shown=10
   render()
 }
 live.reviewlog=r=>{
   btn(r,selectedPeriod(),'period')
   btn(r,'이 기간의 약점 보기','weak')
   historyRows(r,journal.filter(inPeriod),500)
 }
 live.history=r=>{
   el(r,'small','문제집 · 단원 연습 · 시험지　최근 30일 · 최대 200건')
   historyRows(r,journal.filter(x=>dayKey(x.at)>=dayBefore(29)),200)
   goes(r,[['다른 기간 보기','period'],['일정으로','cal']])
 }
 studyStatus.day=(r,date)=>historyRows(r,journal.filter(x=>dayKey(x.at)===date),500)
 live.weak=r=>{
   btn(r,selectedPeriod(),'period')
   const byTopic=new Map()
   for(const {q,ok} of journal.filter(inPeriod)){
     if(ok)continue
     const topic=q.topic||(q.choiceIndex!==undefined?'그래프 읽기':books.find(v=>v.hard.includes(q)).name)
     if(!byTopic.has(topic))byTopic.set(topic,[])
     byTopic.get(topic).push(q)
   }
   if(!byTopic.size)panel(r,'선택한 기간에 틀린 문제가 없어요.')
   for(const [topic,attempts] of [...byTopic].sort((a,b)=>b[1].length-a[1].length)){
     const unique=[...new Set(attempts)]
     const unresolved=unique.filter(q=>!state.get(q).ok)
     el(r,'h3',topic+' · 오답 '+attempts.length+'회')
     el(r,'small','서로 다른 '+unique.length+'문제 · 현재 미해결 '+unresolved.length+'개')
     for(const q of unresolved)btn(r,q.title+' · 다시 풀기',()=>reopen(q),'navrow')
     if(!unresolved.length)panel(r,'이 단원은 모두 다시 맞혔어요.')
   }
   goes(r,[['기간별 풀이 기록','reviewlog'],['전체 오답 노트','wrong']])
 }
 live.allowance=r=>{
   panel(r,'개인 · 오늘 '+quota+'/3회 남음')
   const start=()=>{
     if(!quota)return show('usedquota')
     quota--;pos=0
     drill=volume.hard.slice()
     for(let i=5;i>0;i--){const j=Math.floor(Math.random()*(i+1));[drill[i],drill[j]]=[drill[j],drill[i]]}
     show('shuffle')
   }
   btn(r,quota?'3문제 섞어 풀기':'오늘 이용 한도 확인',start,'primary')
   btn(r,'자체 광고 · 수능 심화 교재','hard')
   btn(r,'일반 문제집','owned')
 }
 live.shuffle=r=>{
   if(!drill.length){
     panel(r,volume.name+' · 무작위 세 문제')
     el(r,'p','한 세트를 열 때 1회 차감돼요. 오늘 '+quota+'/3회 남음')
     return btn(r,'이용 한도와 시작 방법','allowance','primary')
   }
   el(r,'h3','섞어 풀기 '+(pos+1)+'/3')
   question(r,drill[pos],'shuffle')
 }
 live.reversegoal=r=>{
   let goal=7
   const x=field(r,'2ⁿ × 3의 지수 n',3,'range')
   x.min=2;x.max=9
   const status=el(r,'output','')
   x.oninput=()=>status.textContent='목표 '+(3*2**goal)+' · n = '+x.value+' · 현재 값 '+(3*2**Number(x.value))+' · '+(goal===+x.value?'찾았어요!':goal>+x.value?'더 키워 보세요.':'더 줄여 보세요.')
   btn(r,'다른 목표',()=>{goal=goal===9?2:goal+1;x.oninput()})
   x.oninput()
 }
 const concepts=[
  ['제곱의 의미','곱셈과 부호','(−3)² = 9'],
  ['함숫값 대입','제곱의 의미','f(x) = x² + 3일 때 f(−3) = 12'],
  ['꼭짓점의 위치','함숫값 대입','(x − 4)² + 1의 꼭짓점은 (4, 1)'],
  ['구간의 최솟값','꼭짓점의 위치와 수직선 위 거리','축 4에 가장 가까운 구간 [0, 2]의 점은 2']
 ]
 let concept=0,prior=false
 live.skillmap=live.repairpath=live.diagresult=(r,s)=>{
   const {skill,turn,streak}=studyStatus.diagnostic()
   if(s.k==='diagresult')panel(r,'기초 진단 '+skill+'/3개 확인 · '+(skill===3?'기초 확인 완료':turn?concepts[skill][0]+' 연속 정답 '+streak+'/2':'아직 진단 전이에요.'))
   if(s.k==='repairpath'){
     const target=Math.min(skill,3)
     panel(r,'먼저 확인할 개념 · '+concepts[target][0])
     btn(r,'연결된 교재 열기',()=>{page=target;show('reader')},'primary')
   }

   concepts.forEach(([name],i)=>btn(r,(i<skill||prior&&i<2?'✓ ':'')+name,()=>{concept=i;show('skillinfo')},'navrow'))
   btn(r,'이전 진단 반영','priorcredit')
   btn(r,'진단하기','diag','primary')
 }
 live.skillinfo=live.repair=(r,s)=>{
   if(s.k==='repair')el(r,'small','보충 학습 · 먼저 예제를 읽고 내 풀이와 비교해요.')
   const [title,parents,example]=concepts[concept]
   el(r,'h3',title);el(r,'p','필요한 개념 · '+parents);panel(r,example)
   goes(r,[['연결 지도','skillmap'],['개념 진단','diag'],['한 문제 확인','quickcheck']])
 }
 live.priorcredit=r=>btn(r,prior?'반영한 개념 보기':'2개 개념 반영하기',()=>{prior=true;show('skillmap')},'primary')
 const sections=['제곱의 의미','함숫값 대입','꼭짓점의 위치','구간의 최솟값']
 let page=2,title='이차함수의 그래프',tag='공통수학1'
 const marks=new Set([2])
 studyStatus.reader=r=>{
   el(r,'small',title+' · '+tag+' · '+(page+10)+'쪽')
   el(r,'h3',sections[page]);panel(r,concepts[page][2])
   btn(r,'앞쪽',()=>{page--;show('reader')}).disabled=page===0
   btn(r,'다음 쪽',()=>{page++;show('reader')}).disabled=page===sections.length-1
   btn(r,'북마크 관리','mark')
 }
 live.toc=live.readersearch=live.archive=(r,s)=>{
   if(s.k==='toc')el(r,'strong',title+' · 전체 '+sections.length+'개 단원')
   if(s.k==='archive')btn(r,title+' · '+tag,'toc','navrow')
   const x=field(r,'단원 또는 개념 찾기','','search'),list=el(r,'div',null)
   x.oninput=()=>{
     list.replaceChildren()
     sections.forEach((name,i)=>{if((title+' '+name).includes(x.value.trim()))btn(list,(10+i)+'쪽 · '+name,()=>{page=i;show('reader')},'navrow')})
     if(!list.childElementCount)panel(list,'검색 결과가 없어요.')
   }
   x.oninput()
 }
 live.marks=r=>{
   for(const i of marks)btn(r,(10+i)+'쪽 · '+sections[i],()=>{page=i;show('mark')},'navrow')
   if(!marks.size)panel(r,'저장한 페이지가 없어요.')
   btn(r,'목차','toc')
 }
 live.mark=r=>{
   el(r,'small',title+' · '+(10+page)+'쪽')
   el(r,'h3',sections[page]);panel(r,concepts[page][2])
   btn(r,marks.has(page)?'북마크 해제':'북마크 추가',()=>{if(marks.has(page))marks.delete(page);else marks.add(page);show('marks')})
   btn(r,'앞쪽',()=>{page--;show('mark')}).disabled=!page
   btn(r,'다음 쪽',()=>{page++;show('mark')}).disabled=page===3
   btn(r,'본문 열기','reader','primary')
 }
 let draft=null
 live.edit=r=>{
   if(!draft)draft={title,tag}
   const cover=el(r,'div',null,'volume')
   el(cover,'small','공통수학　/　03')
   const name=el(cover,'strong',draft.title)
   el(cover,'span',draft.tag+'　·　'+sections.length+'개 소단원')
   const x=field(r,'교재 제목',draft.title)
   x.defaultValue=draft.title
   x.maxLength=65
   x.oninput=()=>{draft.title=x.value;name.textContent=x.value.trim()||'제목 없음'}
   btn(r,'분류 변경　·　'+draft.tag,'tag','navrow')
   const feedback=el(r,'output','')
   btn(r,'변경사항 저장',()=>{
     if(!x.value.trim()){feedback.textContent='교재 제목을 입력하세요.';x.focus();return}
     title=x.value.trim();tag=draft.tag;draft=null
     r.replaceChildren()
     el(r,'output','교재를 저장했어요. 새로고침 전까지 유지돼요.').setAttribute('role','status')
     el(r,'h3',title);panel(r,tag+' · '+sections.length+'개 소단원')
     btn(r,'교재 목차 열기','toc','primary');btn(r,'다시 편집','edit')
   },'primary')
   btn(r,'취소',()=>{draft=null;show('library')})
 }
 live.tag=r=>{
   if(!draft)draft={title,tag}
   let selected=draft.tag
   const x=field(r,'분류 검색','','search')
   const options=el(r,'div',null,'tagRows')
   const choose=()=>{
     options.replaceChildren()
     for(const t of ['공통수학1',...sections]){
       if(!t.includes(x.value.trim()))continue
       const b=btn(options,t,()=>{selected=t;choose()},'tagOption')
       b.setAttribute('aria-pressed',String(t===selected))
     }
     if(!options.childElementCount)panel(options,'일치하는 분류가 없어요.')
   }
   x.oninput=choose;choose()
   btn(r,'선택 적용',()=>{draft.tag=selected;show('edit')},'primary')
   btn(r,'취소','edit')
 }
 live.printbook=r=>{
   const text=el(r,'output','')
   for(const [name,n] of [['단원',6],['심화 전권',42],['전 단원',654]])btn(r,name+' 인쇄 범위',()=>text.textContent=name+' · '+n+'문항 미리보기. 실제 인쇄는 하지 않아요.')
 }
 const units=['이차함수','등비수열']
 live.manage=r=>{
   units.forEach((u,i)=>el(r,'p',(i+1)+' · '+u))
   btn(r,'순서 바꾸기',()=>{units.reverse();show('manage')})
   btn(r,'이 순서로 보기','enrolled','primary')
 }
 live.runtime=live.enrolled=live.compare=(r,s)=>{
   const stage=studyStatus.stage()
   for(const name of units){
     const math=name==='이차함수'
     if(s.k==='compare'){
       el(r,'strong',name)
       panel(r,math?'2단계 · 6문제 · 기본 확인 2/3, 응용 도전 3/3':'1단계 · 예제 1개 · 목표 지수 찾기')
     }
     const progress=math?stage+'/2단계 완료':'자율 탐구'
     btn(r,name+' · '+(s.k==='runtime'?(math?'단계별 평가':'목표 찾기'):progress),math?'unit':'reversegoal','navrow')
   }
   btn(r,'순서 변경','manage')
 }
 live.policy=r=>{
   panel(r,'기본 확인 · 3문제 중 2개 이상 정답 → 진도 50%')
   panel(r,'응용 도전 · 3문제 모두 정답 → 진도 100%')
   el(r,'p','단원 연습과 선수 진단은 코스 진도에 합산되지 않아요.')
   btn(r,'현재 단계 확인','labstage','primary')
 }
 live.analysis=r=>{
   const stage=studyStatus.stage(),{correct,attempts}=studyStatus.unit()
   el(r,'h3','코스 '+stage+'/2단계 완료 · '+stage*50+'%')
   panel(r,'별도 단원 연습 · '+attempts+'문제 응답 · '+correct+'개 정답')
   const miss=basic.hard.find(q=>state.get(q)?.ok===false)
   if(miss)btn(r,'보충 추천 · '+miss.title,()=>pick(miss,'retryone'),'navrow')
   btn(r,stage===2?'이수 내역':'현재 단계 확인','labstage','primary')
 }
 live.curr=live.coursepreview=(r,s)=>{
   el(r,'strong',s.k==='curr'?'선수 개념부터 차례대로':'이차함수 · 2단계 평가와 자유 연습')
   concepts.forEach(([name],i)=>btn(r,(i+1)+' · '+name,()=>{concept=i;show('skillinfo')},'navrow'))
   btn(r,'통과 조건 보기','policy')
   btn(r,s.k==='curr'?'현재 단계 확인':'코스 찾아보기',s.k==='curr'?'labstage':'course','primary')
 }
 live.mode=live.restrict=(r,s)=>{
   if(s.k==='restrict')el(r,'p','한 번에 한 활동만 열어 집중해요.')
   for(const [title,detail,k] of [['간편 풀이','한 문제씩 풀이 순서를 맞춰요.','flowbuild'],['시험지 풀이','문항을 골라 한 번에 풀고 채점해요.','build'],['약점 복습','틀린 문제부터 다시 풀어요.','retrylist']]){
     const b=btn(r,'',k,'modeChoice')
     el(b,'b',title);el(b,'small',detail)
   }
 }
 live.more=r=>goes(r,[['현재 코스','mycourse'],['레벨 테스트','level'],['제한 모드','restrict'],['내신 대비','school'],['학습 지표','ratingreport']])
 live.school=r=>{
   panel(r,'이차함수 · 내신 대비')
   el(r,'p','함숫값 대입부터 구간의 최솟값까지 여섯 유형 중 시험 범위에 맞는 문항을 고르세요.')
   btn(r,'시험 범위 선택','build','primary')
   btn(r,'약점부터 복습','weak')
 }
 live.ox=r=>{
   panel(r,'y = (x − 2)² + 1일 때 최솟값은 1이다.')
   const p=el(r,'output','')
   for(const c of ['O','X'])btn(r,c,()=>p.textContent=(c==='O'?'정답! ':'다시 확인해요. ')+'x = 2일 때 제곱항은 0이에요.')
 }
 let paper=basic.hard.slice(0,3),index=0,answers=[]
 live.build=r=>{
   const boxes=basic.hard.map(q=>{
     const label=el(r,'label',null),b=el(label,'input',null)
     b.type='checkbox';b.checked=paper.includes(q)
     label.append(' '+q.title)
     b.onchange=()=>{
       const previous=new Map(paper.map((q,i)=>[q,answers[i]]))
       index=0;paper=basic.hard.filter((q,i)=>boxes[i].checked)
       preview.disabled=!paper.length;answers=paper.map(q=>previous.get(q)||'')
       status.textContent=paper.length?paper.length+'문항 선택':'한 문제 이상 선택하세요.'
     }
     return b
   })
   const status=el(r,'output',paper.length?paper.length+'문항 선택':'한 문제 이상 선택하세요.')
   const preview=btn(r,'시험지 미리보기','preview','primary');preview.disabled=!paper.length
 }
 live.preview=r=>{
   paper.forEach((q,i)=>panel(r,(i+1)+'. '+q.text))
   btn(r,answers.some(Boolean)?'답안 이어서 작성':'시험 시작',()=>{index=0;show('exam')},'primary').disabled=!paper.length
   if(answers.some(Boolean))btn(r,'답안 지우고 다시 시작',e=>{
     const b=e.currentTarget
     b.textContent='기존 답안을 지울까요? 다시 눌러 확인'
     b.onclick=()=>{answers=[];index=0;show('exam')}
     btn(r,'취소','preview')
   })
   btn(r,'문항 고르기','build')
 }
 live.exam=r=>{
   if(!paper.length)return live.build(r)
   const row=flex(r)
   paper.forEach((_,i)=>btn(row,String(i+1),()=>{index=i;show('exam')}).setAttribute('aria-pressed',String(i===index)))
   const q=paper[index]
   r.dataset.sheet="exam-"+index+"-"+q.text
   panel(r,q.text)
   const x=field(r,'숫자 답',answers[index]||'','number')
   x.oninput=()=>answers[index]=x.value
   if(index+1<paper.length)btn(r,'다음 문항',()=>{index++;show('exam')},'primary')
   else btn(r,'답안 검토','endexam','primary')
 }
 live.endexam=r=>{
   if(!paper.length)return live.build(r)
   const missing=paper.reduce((n,_,i)=>n+(!answers[i]?1:0),0)
   panel(r,missing?'빈 답 '+missing+'개는 오답으로 처리돼요. 문항을 눌러 답을 수정하세요.':'모든 답안을 입력했어요. 채점 전까지 수정할 수 있어요.')
   paper.forEach((q,i)=>btn(r,(i+1)+'번 · '+(answers[i]||'미응답'),()=>{index=i;show('exam')},'navrow'))
   if(missing)btn(r,'첫 미응답으로',()=>{index=paper.findIndex((_,i)=>!answers[i]);show('exam')})
   btn(r,'채점하기',()=>{
     paper.forEach((q,i)=>{if(answers[i])record(q,answers[i],Number(answers[i])===q.value)})
     show('report')
   },'primary')
 }
 live.report=live.stats=(r,s)=>{
   const ok=i=>!!answers[i]&&Number(answers[i])===paper[i].value
   panel(r,'정답 '+paper.filter((_,i)=>ok(i)).length+' / '+paper.length)
   if(s.k==='stats'){
     const missed=paper.filter((q,i)=>answers[i]&&!ok(i))
     const blank=paper.filter((q,i)=>!answers[i])
     panel(r,'오답 '+missed.length+'개 · 미응답 '+blank.length+'개')
     if(missed.length){
       el(r,'strong','먼저 복습할 계산 · '+missed[0].title)
       panel(r,missed[0].why)
       btn(r,'이 문제 다시 풀기',()=>pick(missed[0],'paperone'),'primary')
     }else if(blank.length)btn(r,'첫 미응답 · '+blank[0].title,()=>pick(blank[0],'paperone'),'primary')
     else el(r,'p','모든 문제를 맞혔어요.')
     return btn(r,'전체 결과 보기','report')
   }
   btn(r,'풀이 분석','stats','primary')
   paper.forEach((q,i)=>btn(r,(i+1)+'번 · '+(ok(i)?'정답':answers[i]?'오답':'미응답')+' · '+q.title,()=>pick(q,'paperone'),'navrow'))
   btn(r,'오답 복습','retrylist')
   btn(r,'다시 시작','preview')
 }
 live.levelbands=r=>{
   const grades=['1등급 · 22.6개 · OVR 1607~2200','2등급 · 18.1개 · OVR 1479~1606','3등급 · 15.6개 · OVR 1379~1478','4등급 · 13.2개 · OVR 1280~1378','5등급 · 10.7개 · OVR 1171~1279','6등급 · 8.2개 · OVR 1061~1170','7등급 · 5.8개 · OVR 924~1060','8등급 · 3.7개 · OVR 828~923','9등급 · 2개 · OVR 800~827']
   const s=el(el(r,'label','예상 정답 수'),'select',null),out=panel(r,'')
   grades.forEach(t=>el(s,'option',t.slice(0,3)))
   s.onchange=()=>out.textContent=grades[s.selectedIndex];s.onchange()
   btn(r,'레벨 테스트 시작','level','primary')
 }
 live.flowbuild=r=>{
   el(r,'strong','5x + 7 = 12')
   const p=panel(r,'첫 번째 계산을 골라요.')
   const a=btn(r,'양변을 5로 나누기',()=>{if(!b.disabled)p.textContent='먼저 상수항을 없애서 한 번에 x를 구해 봐요.';else show('flowresult')})
   const b=btn(r,'양변에서 7 빼기',()=>{p.textContent='5x = 5 · 다음 계산은?';b.disabled=true;a.focus()})
 }
 live.formula=live.flowdetail=(r,s)=>{
   if(s.k==='formula')panel(r,'y = a(x − p)² + q의 꼭짓점은 (p, q)예요. 단, a ≠ 0')
   const out=panel(r,'y = (x − 2)² + 1')
   btn(r,'x = 0 대입',()=>out.textContent='y = (−2)² + 1 = 5 · y절편')
   btn(r,'x = 2 대입',()=>out.textContent='y = 0² + 1 = 1 · 꼭짓점')
   btn(r,'그룹 공유','flowgroups')
 }
 live.flowgroups=r=>{
   const x=field(r,'공통수학 스터디','','checkbox'),out=el(r,'output','')
   btn(r,'공유 체험',()=>out.textContent=x.checked?'그룹 1곳 선택 · 실제로 전송되지 않아요.':'그룹을 선택해 주세요.')
 }
 live.timetable=r=>{
   for(const time of ['오전','오후'])btn(r,time,()=>{out.textContent=time==='오전'?'오전 일정이 없어요.':'18:00~19:00 · 이차함수 복습'})
   const out=panel(r,'18:00~19:00 · 이차함수 복습')
   btn(r,'일정 열기','cal')
 }
 live.ratingreport=r=>{
   el(r,'small','최근 7일과 이전 7일 비교 · 예시 12문항')
   const p=panel(r,'상승 개념 · 일차함수 +12.0점')
   for(const t of ['상승 개념 · 일차함수 +12.0점','보완 개념 · 제곱의 의미','현재 강점 · 함숫값 대입'])btn(r,t.split(' · ')[0],()=>p.textContent=t)
 }
 live.graphexample=r=>{el(r,'strong','y = (x − 2)² + 1');btn(r,'그래프에서 조절하기','graph','primary')}
 live.focusing=r=>{live.focus(r);r.querySelector('[data-tool=go]').click()}
 live.unlockfocus=r=>{live.focusing(r);r.querySelector('[data-tool=go]').click()}
 live.daily=r=>{btn(r,'오늘의 연습 문제 풀기',()=>pick(basic.hard[0],'paperone'),'primary')}
 live.solvetips=r=>goes(r,[['필기 도구 고르기','pen'],['풀이 노트','pad']])
 live.signupinvalid=r=>btn(r,'계정 입력 규칙 확인','account')
})()
