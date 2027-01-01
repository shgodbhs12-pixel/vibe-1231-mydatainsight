# MyDataInsight

CSV 파일을 올리면 표, 요약 통계, 차트를 보여 주고, 동의한 경우에만 GPT가 해석과 질문에 답하는 웹앱입니다. 숫자는 브라우저에서 계산하고, GPT는 그 결과를 설명합니다.

로컬에서도 실행할 수 있고, Vercel에도 배포할 수 있습니다. OpenAI API 키는 브라우저가 아니라 서버 환경 변수에만 넣습니다.

## 웹앱 준비

1. Node.js를 설치합니다.
2. 이 폴더에서 패키지를 설치합니다.

```bash
npm install
```

3. `.env.example`을 복사해 `.env`를 만들고, 서버용 값을 넣습니다. `VITE_` 접두사는 붙이지 마세요.

```env
OPENAI_API_KEY=여기에_키
OPENAI_MODEL=gpt-4o-mini
```

4. 개발 서버를 실행합니다.

```bash
npm run dev
```

브라우저에서 안내된 주소로 접속한 뒤 CSV를 올립니다. 예제 파일은 `data-churn-s100.csv`, `sample_sales.csv`입니다.

## Vercel 배포

이 앱은 화면(Vite)과 GPT용 서버 함수(`api/`)를 함께 올립니다.

1. 코드를 GitHub 저장소에 올립니다. `.env`는 올리지 않습니다.
2. [Vercel](https://vercel.com)에 로그인한 뒤 **Add New Project**로 저장소를 가져옵니다.
3. 저장소 맨 바깥에 `package.json`이 없고 안쪽 폴더 `vibe-1231-mydatainsight-master`에 있다면, **Root Directory**를 그 안쪽 폴더로 지정합니다. 이 프로젝트는 바깥 폴더에서도 배포되도록 맞춰 두었습니다.
4. Framework는 Vite, Build Command는 `npm run build`, Output Directory는 `dist`입니다.
5. **Environment Variables**에 아래 두 값을 넣습니다. 이름 앞에 `VITE_`를 붙이면 안 됩니다.

```env
OPENAI_API_KEY=여기에_키
OPENAI_MODEL=gpt-4o-mini
```

6. **Deploy**를 누릅니다.

배포가 끝나면 Vercel이 알려 주는 주소로 접속합니다. 키를 나중에 바꿨다면 다시 배포해야 새 값이 적용됩니다.

키가 없거나 GPT가 실패해도 표, 통계, 차트는 그대로 동작합니다. GPT 요청은 한 번에 약 4.5MB까지 보낼 수 있습니다. 파일이 크면 분석할 열을 줄여 주세요.

## 웹앱 사용 순서

1. **업로드**: CSV 1개, 최대 10MB, 50,000행. UTF-8과 EUC-KR(CP949)을 지원합니다.
2. **테이블**: 검색, 정렬, 열 선택 후 **분석 시작**
3. **요약**: 결측, 고유값, 기술통계, 열 유형 변경
4. **차트 생성**: Chart.js로 막대, 선, 원, 산점도, 버블 차트를 그립니다. 탭을 열면 추천 차트를 항목별 카드로 미리 보여 줍니다. 동의 후 GPT 분석을 누르면 AI 추천 차트 3~6개로 바꿉니다. PNG로 저장할 수 있습니다.
5. **질문**: 분석이 시작된 뒤 데이터에 대해 물을 수 있습니다. 동의 후 GPT 분석을 누르면 이 데이터에 맞는 추천 질문 6개를 먼저 보여 줍니다.

GPT에는 선택한 데이터를 보냅니다. 요약 화면은 한 번에 20개만 보여 가독성을 지킵니다. GPT 이용 동의는 요약, 차트 생성, 질문하기 탭에서 받습니다. 키가 없거나 GPT가 실패해도 표, 통계, 차트는 그대로 동작합니다.

업로드한 CSV와 분석 결과는 브라우저에 저장됩니다. 페이지를 새로고침해도 이어서 볼 수 있습니다. 화면 위쪽에서 현재 데이터 이름과 저장 용량을 확인하고, **로컬 스토리지 비우기**로 불러온 데이터와 분석 결과를 지울 수 있습니다.

## 명령

```bash
npm run dev
npm run build
npm test
```

## 노트북

같은 폴더의 `csv_data_analysis.ipynb`는 파이썬으로 CSV를 탐색하는 노트북입니다.

```bash
pip install -r requirements.txt
```

1. `csv_data_analysis.ipynb`를 엽니다.
2. 셀을 위에서부터 순서대로 실행합니다.
3. 기본값은 예제 파일 `data-churn-s100.csv`입니다.
4. 내 파일을 쓰려면 **CSV 업로드** 버튼을 누르거나 `CSV_PATH`에 경로를 넣습니다.

## 파일 안내

| 파일 | 설명 |
|---|---|
| `src/` | 웹앱 화면과 계산 코드 |
| `api/` | GPT 분석·질문·추천 차트 서버 API |
| `vercel.json` | Vercel 배포 설정 |
| `.env.example` | 환경 변수 예시. 실제 키는 `.env` 또는 Vercel 환경 변수에만 넣습니다 |
| `csv_data_analysis.ipynb` | 분석 노트북 |
| `data-churn-s100.csv` | 고객 이탈 예제 데이터 (100행) |
| `sample_sales.csv` | 한글 매출 예제 데이터 |
| `mydatainsight_plan.md` | 원래 앱 기획서 |

## 참고

- `.env`는 저장소에 올리지 않습니다.
- 이메일, 전화번호, 이름처럼 민감한 열은 GPT로 보내지 않도록 처리합니다.
- 고객 이탈(`Churn`) 열이 있으면 노트북에서 참고 Colab과 같은 이탈 분석을 합니다.
- 한글 CSV는 UTF-8, EUC-KR(CP949)을 지원합니다.
